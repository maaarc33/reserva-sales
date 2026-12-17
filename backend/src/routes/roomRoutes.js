const router = require('express').Router();
const auth = require('../middleware/auth');
const { listRooms, createRoom } = require('../controllers/roomController');
const { listByRoom } = require('../controllers/reservationController');

router.get('/', listRooms);
router.post('/', createRoom);
router.get('/:id/reservations', auth.optional, listByRoom);

module.exports = router;