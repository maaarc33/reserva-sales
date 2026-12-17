const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

function readToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

// Comprova el token abans d'executar la ruta (obligatori)
function auth(req, res, next) {
  const token = readToken(req);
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

// Si hi ha un token vàlid, identifica l'usuari; si no, la petició continua com a anònima
function optionalAuth(req, res, next) {
  const token = readToken(req);
  if (token) {
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch {
      // token invàlid o caducat: es tracta com a anònim
    }
  }
  next();
}

module.exports = auth;
module.exports.optional = optionalAuth;