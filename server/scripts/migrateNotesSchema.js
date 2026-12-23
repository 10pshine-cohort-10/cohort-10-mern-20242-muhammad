'use strict';

require('dotenv').config();

// Use dedicated migration credentials when configured; runtime credentials are
// retained as a development fallback.
if (process.env.DB_MIGRATION_USER) process.env.DB_USER = process.env.DB_MIGRATION_USER;
if (process.env.DB_MIGRATION_PASSWORD !== undefined) {
  process.env.DB_PASSWORD = process.env.DB_MIGRATION_PASSWORD;
}

const db = require('../src/config/db');
const { ensureNotesSchemaColumns } = require('../src/models/notesModel');

ensureNotesSchemaColumns()
  .then(() => {
    console.info('Notes schema migration completed successfully.');
  })
  .catch(
    /** @param {unknown} error */
    (error) => {
      console.error('Notes schema migration failed.', error);
      process.exitCode = 1;
    }
  )
  .finally(async () => {
    try {
      await db.pool.end();
    } catch (error) {
      /** @type {unknown} */
      const cleanupError = error;
      console.error('Database pool cleanup failed.', cleanupError);
      process.exitCode = 1;
    }
  });
