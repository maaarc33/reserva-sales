// Crea (o actualitza) un conjunt de sales a la base de dades
const mongoose = require('mongoose');
const Room = require('./src/models/Room');
const { MONGO_URI } = require('./src/config');

const rooms = [
  { name: 'Sala 1', capacity: 6, location: 'Biblioteca' },
  { name: 'Sala 2', capacity: 4, location: 'Biblioteca' },
  { name: 'Sala 3', capacity: 8, location: 'Edifici principal' },
  { name: 'Sala 4', capacity: 2, location: 'Edifici principal' }
];

async function main() {
  await mongoose.connect(MONGO_URI);
  for (const room of rooms) {
    // Si ja existeix una sala amb aquest nom, l'actualitza; si no, la crea
    await Room.updateOne({ name: room.name }, { $set: room }, { upsert: true });
  }
  console.log('Sales a la base de dades:', await Room.countDocuments());
  await mongoose.disconnect();
}

main().catch(err => {
  console.error('Error:', err.message);
  process.exit(1);
});