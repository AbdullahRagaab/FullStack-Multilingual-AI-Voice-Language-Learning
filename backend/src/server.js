const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const dotenv = require('dotenv');

dotenv.config();

const conversationRoutes = require('./routes/conversation');

if (!process.env.MONGODB_URI) {
  console.error('Missing required environment variable: MONGODB_URI');
  process.exit(1);
}

const app = express();
const PORT = process.env.PORT || 5000;

// Render runs behind a proxy, so the real client IP comes from X-Forwarded-For.
app.set('trust proxy', 1);

const allowedOrigins = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'https://abdullah-multilingual.vercel.app',
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',').map((s) => s.trim()) : []),
];

app.use(helmet());
app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || allowedOrigins.includes(origin)),
    allowedHeaders: ['Content-Type', 'X-Client-Id'],
  })
);
app.use(express.json({ limit: '20kb' }));

// General limit, and a tighter one on the endpoint that calls the AI.
app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 120, standardHeaders: true, legacyHeaders: false }));
app.use(
  '/api/conversation/send',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 15,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many messages. Please wait a minute.' },
  })
);

app.get('/health', (req, res) => res.json({ ok: true }));
app.use('/api/conversation', conversationRoutes);

// Last-resort handler: bad JSON, oversized bodies and unexpected errors never leak details.
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500;
  if (status >= 500) console.error('Unhandled error:', err.message);
  res.status(status >= 400 && status < 500 ? status : 500).json({
    error: status === 413 ? 'Request too large' : status < 500 ? 'Bad request' : 'Internal server error',
  });
});

mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => console.log('MongoDB connected'))
  .catch((err) => console.error('MongoDB connection error:', err.message));

app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
