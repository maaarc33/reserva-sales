const mongoose = require('mongoose');
const app = require('./src/app');
const { PORT, MONGO_URI } = require('./src/config');

mongoose.connect(MONGO_URI)
  .then(() => {
    console.log('Connectat a MongoDB');
    app.listen(PORT, () => console.log(`Servidor a http://localhost:${PORT}`));
  })
  .catch(err => console.error('Error de connexió:', err.message));