const mongoose = require('mongoose');
const Room = require('../models/Room');
const Reservation = require('../models/Reservation');

// Crear una reserva (cal estar autenticat)
async function createReservation(req, res) {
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

  // 4. Guardar. Si dues peticions arriben alhora, els índexs únics de MongoDB rebutgen la segona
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
      // keyPattern indica quin índex únic ha fallat
      if (err.keyPattern?.userId) {
        return res.status(409).json({ error: 'Ja tens una reserva en aquesta franja en una altra sala' });
      }
      return res.status(409).json({ error: 'Aquesta franja ja està reservada' });
    }
    throw err;
  }
}

// Veure les reserves d'una sala en un dia.
// Minimització de dades: només es mostra el nom de l'usuari a les seves pròpies reserves.
async function listByRoom(req, res) {
  const { date } = req.query;
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Sala no vàlida' });
  }
  const reservations = await Reservation.find({ room: req.params.id, date });
  const me = req.user?.id;
  res.json(reservations.map(r => {
    const mine = !!me && String(r.userId) === me;
    return {
      _id: r._id,
      room: r.room,
      date: r.date,
      startHour: r.startHour,
      endHour: r.endHour,
      mine,
      ...(mine ? { user: r.user } : {})
    };
  }));
}

// Cancel·lar una reserva (només el propietari)
async function cancelReservation(req, res) {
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
}

module.exports = { createReservation, listByRoom, cancelReservation };