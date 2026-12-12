const router = require('express').Router();
const { listRooms, createRoom } = require('../controllers/roomController');
const { listByRoom } = require('../controllers/reservationController');

router.get('/', listRooms);
router.post('/', createRoom);
router.get('/:id/reservations', listByRoom);

module.exports = router;