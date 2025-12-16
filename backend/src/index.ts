import express from "express";
import cors from "cors";
import authRoutes from './authRoutes.js'
import applianceRoutes from './applianceRoutes.js'
import dataRoutes from './dataRoutes.js'

const app = express();

// Middleware
app.use(cors()); // Enable CORS for all routes
app.use(express.json({ limit: '10mb' })); // Parse JSON bodies
app.use(express.urlencoded({ extended: true })); // Parse URL-encoded bodies

// Ensure req.body is always an object
app.use((req, res, next) => {
  if (!req.body) {
    req.body = {};
  }
  next();
});

// Routes
app.use('/auth', authRoutes);
app.use('/appliance', applianceRoutes);
app.use('/data', dataRoutes);

// Legacy routes for backward compatibility (remove after frontend update)
app.post("/on", (_, res) => {
  // TODO: Remove after frontend is updated to use authenticated routes
  res.status(401).json({ error: 'Authentication required' });
});

app.post("/off", (_, res) => {
  // TODO: Remove after frontend is updated to use authenticated routes
  res.status(401).json({ error: 'Authentication required' });
});

const PORT = 3000;
const server = app.listen(PORT, () => console.log(`Backend running on :${PORT}`));

function gracefulShutdown(signal?: string) {
  console.log(`Received ${signal ?? 'shutdown'} - closing server...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
  // Force exit if close doesn't complete within 10s
  setTimeout(() => {
    console.error('Forcing shutdown.');
    process.exit(1);
  }, 10000).unref();
}

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('uncaughtException', (err) => {
  console.error('Uncaught exception', err);
  gracefulShutdown('uncaughtException');
});
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled rejection', reason);
  gracefulShutdown('unhandledRejection');
});
