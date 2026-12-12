module.exports = {
  PORT: process.env.PORT || 3000,
  MONGO_URI: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/reservas',
  // En producció el secret ha de venir d'una variable d'entorn
  JWT_SECRET: process.env.JWT_SECRET || 'secret-nomes-per-a-desenvolupament',
  CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:4200'
};