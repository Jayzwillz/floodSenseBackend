require('dotenv').config();
const express = require('express');
const cors = require('cors');
const app = express();

const allowedOrigin = process.env.FRONTEND_ORIGIN;
const devOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]);
app.use(cors({
  origin: (origin, callback) => {
    // Allow non-browser requests (no origin) and dev origins
    if (!origin || devOrigins.has(origin)) {
      return callback(null, true);
    }
    // Allow configured production origin
    if (allowedOrigin && origin === allowedOrigin) {
      return callback(null, true);
    }
    callback(new Error('Not allowed by CORS'));
  },
  credentials: true,
}));
app.use(express.json());


const apiRoutes = require('./routes');
app.get('/', (req, res) => {
  res.send('FloodSense backend is running!');

});
app.use('/api', apiRoutes);

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
