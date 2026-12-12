const Room = require('../models/Room');

async function listRooms(req, res) {
  const rooms = await Room.find();
  res.json(rooms);
}

async function createRoom(req, res) {
  try {
    const room = await Room.create(req.body);
    res.status(201).json(room);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
}

module.exports = { listRooms, createRoom };