const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

// Comprova el token abans d'executar la ruta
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

module.exports = auth;