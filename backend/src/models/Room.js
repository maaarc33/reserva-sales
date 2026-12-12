const mongoose = require('mongoose');

const roomSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true },
  capacity: { type: Number, required: true, min: 1 },
  location: { type: String, default: '' }
});

module.exports = mongoose.model('Room', roomSchema);