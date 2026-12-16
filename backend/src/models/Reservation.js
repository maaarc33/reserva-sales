const mongoose = require('mongoose');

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

// Un usuari no pot tenir dues reserves a la mateixa hora, encara que siguin en sales diferents
reservationSchema.index(
  { userId: 1, date: 1, slots: 1 },
  { unique: true, partialFilterExpression: { userId: { $exists: true } } }
);

module.exports = mongoose.model('Reservation', reservationSchema);