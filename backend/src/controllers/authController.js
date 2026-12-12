const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { JWT_SECRET } = require('../config');

async function register(req, res) {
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
}

async function login(req, res) {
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
}

module.exports = { register, login };