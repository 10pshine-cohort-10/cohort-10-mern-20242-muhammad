'use strict';

const notesService = require('../services/notesService');
const logger = require('../config/logger');
const AppError = require('../utils/AppError');

/**
 * @typedef {import('express').Request & { user: { userId: number, email: string } }} AuthenticatedNoteRequest
 * @typedef {Object} UpdateNoteBody
 * @property {string} [title]
 * @property {string} [content]
 * @property {string} [category]
 * @property {string|string[]} [tags]
 * @property {number|boolean|string} [is_pinned]
 * @property {number|boolean|string} [is_favorite]
 * @property {number|string} [expected_revision]
 * @property {number|boolean} [expected_is_pinned]
 * @property {number|boolean} [expected_is_favorite]
 */

/**
 * Create a new note.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function createNote(req, res, next) {
  try {
    const expectedUserHeader = req.headers?.['x-expected-user-id'];
    const expectedUserId = Number(expectedUserHeader);
    if (expectedUserHeader !== undefined &&
        (!Number.isSafeInteger(expectedUserId) || expectedUserId !== req.user.userId)) {
      throw new AppError('The signed-in account changed. Reload before saving this note.', 409, 'ACCOUNT_CHANGED');
    }
    const { title, content, category, tags, is_pinned, is_favorite } = req.body;
    const note = await notesService.createNote(req.user.userId, {
      title,
      content,
      category,
      tags,
      is_pinned,
      is_favorite,
    });
    logger.info({ event: 'note.created', userId: req.user.userId, noteId: note.id }, 'Note created successfully');
    return res.status(201).json({
      success: true,
      message: 'Note created successfully',
      data: { note },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get all notes for the authenticated user with filtering, sorting, and pagination.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function getAllNotes(req, res, next) {
  try {
    const { page, limit, search, favorite, pinned, category, tag, sort } = req.query;

    const scalarFilters = { search, category, tag, sort, favorite, pinned, page, limit };
    for (const [key, value] of Object.entries(scalarFilters)) {
      if (value !== undefined && typeof value !== 'string') {
        return res.status(400).json({
          success: false,
          message: `Query parameter "${key}" must be a string`,
          code: 'VALIDATION_ERROR',
        });
      }
    }

    /** @type {import('../services/notesService').NoteFilters} */
    const filters = {};
    if (typeof search === 'string') filters.search = search;
    if (typeof favorite === 'string') filters.favorite = favorite;
    if (typeof pinned === 'string') filters.pinned = pinned;
    if (typeof category === 'string') filters.category = category;
    if (typeof tag === 'string') filters.tag = tag;
    if (typeof sort === 'string') filters.sort = sort;

    const { items: notes, pagination } = await notesService.getPaginatedNotesByUser(
      req.user.userId,
      filters,
      typeof page === 'string' ? page : undefined,
      typeof limit === 'string' ? limit : undefined
    );

    logger.debug({ event: 'notes.list', userId: req.user.userId, count: notes.length }, 'Notes retrieved');
    return res.json({
      success: true,
      message: 'Notes retrieved successfully',
      data: { notes, pagination },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Get a single note by id.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function getNoteById(req, res, next) {
  try {
    const note = await notesService.getNoteById(req.params.id, req.user.userId);
    logger.debug({ event: 'note.get', userId: req.user.userId, noteId: note.id }, 'Note retrieved');
    return res.json({
      success: true,
      message: 'Note retrieved successfully',
      data: { note },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Update an existing note.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function updateNote(req, res, next) {
  try {
    /** @type {UpdateNoteBody} */
    const body = req.body;
    const { title, content, category, tags, is_pinned, is_favorite, expected_revision, expected_is_pinned, expected_is_favorite } = body;
    const note = await notesService.updateNote(req.params.id, req.user.userId, {
      title,
      content,
      category,
      tags,
      is_pinned,
      is_favorite,
      expected_revision: expected_revision === undefined ? undefined : Number(expected_revision),
      expected_is_pinned,
      expected_is_favorite,
    });
    logger.info({ event: 'note.updated', userId: req.user.userId, noteId: note.id }, 'Note updated successfully');
    return res.json({
      success: true,
      message: 'Note updated successfully',
      data: { note },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Delete a note by id.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function deleteNote(req, res, next) {
  try {
    await notesService.deleteNote(req.params.id, req.user.userId);
    logger.info(
      { event: 'note.deleted', userId: req.user.userId, noteId: Number(req.params.id) },
      'Note deleted successfully'
    );
    return res.json({
      success: true,
      message: 'Note deleted successfully',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Export an owned note in txt, md, or pdf format.
 * @param {AuthenticatedNoteRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function exportNote(req, res, next) {
  try {
    const format = typeof req.query.format === 'string' ? req.query.format : 'txt';
    const { buffer, contentType, filename } = await notesService.exportNote(
      req.params.id,
      req.user.userId,
      format
    );
    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    return res.status(200).send(buffer);
  } catch (err) {
    next(err);
  }
}

/**
 * @typedef {Object} ImportNoteRequestBody
 * @property {string} [filename]
 * @property {string} [content]
 */

/**
 * Import a note from filename and text content.
 * @param {AuthenticatedNoteRequest & { body: ImportNoteRequestBody }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function importNote(req, res, next) {
  try {
    const expectedUserHeader = req.headers?.['x-expected-user-id'];
    const expectedUserId = Number(expectedUserHeader);
    if (expectedUserHeader !== undefined &&
        (!Number.isSafeInteger(expectedUserId) || expectedUserId !== req.user.userId)) {
      throw new AppError('The signed-in account changed. Reload before importing this note.', 409, 'ACCOUNT_CHANGED');
    }
    const { filename, content } = req.body;
    const isVersionedRoute =
      Boolean(/** @type {{ isVersionedNotesRoute?: boolean }} */ (req).isVersionedNotesRoute) ||
      res.locals?.importMode === 'structured' ||
      String(req.baseUrl || '').toLowerCase() === '/api/v2/notes';
    const note = await notesService.importNote(
      req.user.userId,
      { filename, content },
      { literal: !isVersionedRoute }
    );
    logger.info({ event: 'note.imported', userId: req.user.userId, noteId: note.id }, 'Note imported successfully');
    return res.status(201).json({
      success: true,
      message: 'Note imported successfully',
      data: { note },
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  createNote,
  getAllNotes,
  getNoteById,
  updateNote,
  deleteNote,
  exportNote,
  importNote,
};
