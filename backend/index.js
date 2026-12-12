const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

// En producció el secret ha de venir d'una variable d'entorn
const JWT_SECRET = process.env.JWT_SECRET || 'secret-nomes-per-a-desenvolupament';

const app = express();
app.use(express.json());
app.use(cors({ origin: 'http://localhost:4200' }));

// ===================== MODELS =====================

const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  capacity: { type: Number, required: true, min: 1 },
  location: { type: String, default: '' }
});
const Room = mongoose.model('Room', roomSchema);

const userSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true }
});
const User = mongoose.model('User', userSchema);

const reservationSchema = new mongoose.Schema({
  room: { type: mongoose.Schema.Types.ObjectId, ref: 'Room', required: true },
  user: { type: String, required: true },                          // nom (per mostrar)
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },   // propietari de la reserva
  date: { type: String, required: true },      // format YYYY-MM-DD
  startHour: { type: Number, required: true }, // 8..21
  endHour: { type: Number, required: true },   // 9..22
  slots: { type: [Number], default: [] }       // hores ocupades, p. ex. [10, 11]
});
// L'índex únic fa que MongoDB rebutgi qualsevol solapament, encara que dues peticions arribin alhora
reservationSchema.index({ room: 1, date: 1, slots: 1 }, { unique: true });
const Reservation = mongoose.model('Reservation', reservationSchema);

// ===================== AUTENTICACIÓ =====================

// Middleware: comprova el token abans d'executar la ruta
function auth(req, res, next) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) {
    return res.status(401).json({ error: 'Cal iniciar sessió' });
  }
  try {
    req.user = jwt.verify(token, JWT_SECRET); // { id, name, iat, exp }
    next();
  } catch {
    res.status(401).json({ error: 'Sessió no vàlida o caducada' });
  }
}

// Registre
app.post('/api/auth/register', async (req, res) => {
  const { name, email, password } = req.body ?? {};
  if (typeof name !== 'string' || typeof email !== 'string' || typeof password !== 'string' ||
      !name.trim() || !email.trim()) {
    return res.status(400).json({ error: 'Falten dades' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'La contrasenya ha de tenir almenys 6 caràcters' });
  }
  try {
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, passwordHash });
    res.status(201).json({ id: user._id, name: user.name, email: user.email });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Aquest correu ja està registrat' });
    }
    res.status(400).json({ error: err.message });
  }
});

// Login
app.post('/api/auth/login', async (req, res) => {
  const { email, password } = req.body ?? {};
  if (typeof email !== 'string' || typeof password !== 'string') {
    return res.status(400).json({ error: 'Falten dades' });
  }
  const user = await User.findOne({ email: email.toLowerCase().trim() });
  const ok = user && await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    // Mateix missatge si falla el correu o la contrasenya
    return res.status(401).json({ error: 'Correu o contrasenya incorrectes' });
  }
  const token = jwt.sign({ id: String(user._id), name: user.name }, JWT_SECRET, { expiresIn: '2h' });
  res.json({ token, id: String(user._id), name: user.name });
});

// ===================== SALES =====================

app.get('/api/rooms', async (req, res) => {
  const rooms = await Room.find();
  res.json(rooms);
});

app.post('/api/rooms', async (req, res) => {
  try {
    const room = await Room.create(req.body);
    res.status(201).json(room);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// ===================== RESERVES =====================

// Crear una reserva (cal estar autenticat)
app.post('/api/reservations', auth, async (req, res) => {
  const { room, date, startHour, endHour } = req.body ?? {};

  // 1. Validacions bàsiques
  if (!room || !date || startHour === undefined || endHour === undefined) {
    return res.status(400).json({ error: 'Falten dades' });
  }
  if (!mongoose.isValidObjectId(room)) {
    return res.status(400).json({ error: 'Sala no vàlida' });
  }
  if (!/^2027-02-(0[1-9]|1\d|2[0-8])$/.test(date)) {
    return res.status(400).json({ error: "La data ha d'estar entre 2027-02-01 i 2027-02-28" });
  }
  if (!Number.isInteger(startHour) || !Number.isInteger(endHour) ||
      startHour < 8 || endHour > 22 || startHour >= endHour) {
    return res.status(400).json({ error: 'Horari no vàlid (8-22 h, inici < fi)' });
  }

  // 2. La sala ha d'existir
  const roomExists = await Room.exists({ _id: room });
  if (!roomExists) {
    return res.status(404).json({ error: 'La sala no existeix' });
  }

  // 3. Control de solapament
  const overlap = await Reservation.findOne({
    room,
    date,
    startHour: { $lt: endHour },
    endHour: { $gt: startHour }
  });
  if (overlap) {
    return res.status(409).json({ error: 'Aquesta franja ja està reservada' });
  }

  // 4. Guardar. Si dues peticions arriben alhora, l'índex únic de MongoDB rebutja la segona
  const slots = Array.from({ length: endHour - startHour }, (_, i) => startHour + i);
  try {
    const reservation = await Reservation.create({
      room,
      user: req.user.name,
      userId: req.user.id,
      date,
      startHour,
      endHour,
      slots
    });
    res.status(201).json(reservation);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ error: 'Aquesta franja ja està reservada' });
    }
    throw err;
  }
});

// Veure les reserves d'una sala en un dia (públic)
app.get('/api/rooms/:id/reservations', async (req, res) => {
  const { date } = req.query;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Sala no vàlida' });
  }
  const reservations = await Reservation.find({ room: req.params.id, date });
  res.json(reservations);
});

// Cancel·lar una reserva (només el propietari)
app.delete('/api/reservations/:id', auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(404).json({ error: 'Reserva no trobada' });
  }
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) {
    return res.status(404).json({ error: 'Reserva no trobada' });
  }
  if (String(reservation.userId) !== req.user.id) {
    return res.status(403).json({ error: 'Només pots cancel·lar les teves reserves' });
  }
  await reservation.deleteOne();
  res.status(204).send();
});

// ===================== ARRENCADA =====================

mongoose.connect('mongodb://127.0.0.1:27017/reservas')
  .then(() => {
    console.log('Connectat a MongoDB');
    app.listen(3000, () => console.log('Servidor a http://localhost:3000'));
  })
  .catch(err => console.error('Error de connexió:', err.message));