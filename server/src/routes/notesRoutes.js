'use strict';

const { Router } = require('express');
const { protect } = require('../middleware/authMiddleware');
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
} = require('../controllers/notesController');

const router = Router();

router.use(protect);

router.get('/', noteListValidation, validate, getAllNotes);
router.post('/', noteValidation, validate, createNote);
router.get('/:id', getNoteById);
router.put('/:id', updateNoteValidation, validate, updateNote);
router.delete('/:id', deleteNote);

module.exports = router;
