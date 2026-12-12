const router = require('express').Router();
const auth = require('../middleware/auth');
const { createReservation, cancelReservation } = require('../controllers/reservationController');

router.post('/', auth, createReservation);
router.delete('/:id', auth, cancelReservation);

module.exports = router;