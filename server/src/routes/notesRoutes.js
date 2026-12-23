'use strict';

const { Router } = require('express');
const { protect } = require('../middleware/authMiddleware');
const AppError = require('../utils/AppError');
const {
  noteValidation,
  updateNoteValidation,
  noteListValidation,
  validate,
} = require('../middleware/validateMiddleware');
const {
  createNote,
  getAllNotes,
  getNoteById,
  updateNote,
  deleteNote,
  exportNote,
  importNote,
} = require('../controllers/notesController');

/** @type {import('express').Router} */
const router = Router();

router.use(protect);

router.get('/', noteListValidation, validate, getAllNotes);
router.post('/import', importNote);
router.post('/', noteValidation, validate, createNote);
router.get('/:id/export', exportNote);
router.get('/:id', getNoteById);
router.put('/:id', updateNoteValidation, validate, updateNote);
router.delete('/:id', deleteNote);

/** @type {import('express').RequestHandler} */
const requireExpectedAccount = (req, res, next) => {
  if (req.headers['x-expected-user-id'] === undefined) {
    return next(new AppError('An expected account is required for this operation.', 400, 'EXPECTED_ACCOUNT_REQUIRED'));
  }
  return next();
};

/** @type {import('express').RequestHandler} */
const requireExpectedRevision = (req, res, next) => {
  if (!req.body || req.body.expected_revision === undefined) {
    return next(new AppError('An expected note revision is required for this operation.', 400, 'EXPECTED_REVISION_REQUIRED'));
  }
  return next();
};

/** @type {import('express').Router} */
const versionedRouter = Router();
versionedRouter.use(protect);
versionedRouter.use((req, res, next) => {
  /** @type {import('express').Request & { isVersionedNotesRoute?: boolean }} */ (req).isVersionedNotesRoute = true;
  res.locals.importMode = 'structured';
  next();
});
versionedRouter.get('/', noteListValidation, validate, getAllNotes);
versionedRouter.post('/import', requireExpectedAccount, importNote);
versionedRouter.post('/', requireExpectedAccount, noteValidation, validate, createNote);
versionedRouter.get('/:id/export', exportNote);
versionedRouter.get('/:id', getNoteById);
versionedRouter.put('/:id', requireExpectedRevision, updateNoteValidation, validate, updateNote);
versionedRouter.delete('/:id', deleteNote);

module.exports = { router, versionedRouter };
