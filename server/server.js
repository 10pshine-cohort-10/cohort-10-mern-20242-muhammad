'use strict';

require('dotenv').config();

// Validate required environment variables at startup — before loading any module
if (!process.env.JWT_SECRET || !process.env.JWT_SECRET.trim()) {
  console.error('JWT_SECRET is missing or empty. Set it before starting the server.');
  process.exit(1);
}

const logger = require('./src/config/logger');
const { verifyNotesSchema } = require('./src/models/notesModel');
/**
 * Handle uncaught exceptions gracefully.
 * @param {Error} err
 * @returns {void}
 */
process.on('uncaughtException', (err) => {
  logger.error({ err }, 'Uncaught Exception — shutting down');
  process.exit(1);
});
const app = require('./src/app');

const PORT = process.env.PORT || 5000;

/** @type {import('http').Server | null} */
let server = null;

/**
 * Verify the migrated schema with the serving identity and start the HTTP server.
 * @returns {Promise<void>}
 */
async function startServer() {
  try {
    await verifyNotesSchema();
  } catch (err) {
    logger.error({ err }, 'Notes schema verification failed — shutting down');
    process.exit(1);
  }

  server = app.listen(PORT, () => {
    logger.info({ port: PORT, env: process.env.NODE_ENV || 'development' }, 'Server started');
  });
}

startServer();

/**
 * Graceful shutdown on SIGTERM signal.
 * @returns {void}
 */
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  /** @type {ReturnType<typeof setTimeout>} */
  const timer = setTimeout(() => {
    logger.error('Forced shutdown due to timeout');
    process.exit(1);
  }, 5000);
  timer.unref();
  if (server) {
    server.close(() => {
      clearTimeout(timer);
      logger.info('Server closed');
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
});

/**
 * Handle unhandled promise rejections gracefully.
 * @param {unknown} reason
 * @param {Promise<unknown>} promise
 * @returns {void}
 */
process.on('unhandledRejection', (reason, promise) => {
  const errorObj = reason instanceof Error ? reason : new Error(String(reason));
  logger.error({ err: errorObj, promise }, 'Unhandled Rejection — shutting down');
  /** @type {ReturnType<typeof setTimeout>} */
  const timer = setTimeout(() => {
    logger.error('Forced shutdown due to timeout');
    process.exit(1);
  }, 5000);
  timer.unref();
  if (server) {
    server.close(() => {
      clearTimeout(timer);
      process.exit(1);
    });
  } else {
    process.exit(1);
  }
});
