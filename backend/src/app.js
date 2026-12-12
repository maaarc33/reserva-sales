const express = require('express');
const cors = require('cors');
const { CORS_ORIGIN } = require('./config');

const app = express();
app.use(express.json());
app.use(cors({ origin: CORS_ORIGIN }));

app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/rooms', require('./routes/roomRoutes'));
app.use('/api/reservations', require('./routes/reservationRoutes'));

module.exports = app;