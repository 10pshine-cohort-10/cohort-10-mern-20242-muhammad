'use strict';

const notesModel = require('../models/notesModel');
const { sanitizePlainText, sanitizeRichContent } = require('../utils/sanitize');

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

/**
 * @typedef {Object} NotePayload
 * @property {string} title
 * @property {string} [content]
 * @property {string} [category]
 * @property {string|string[]} [tags]
 * @property {number|boolean} [is_pinned]
 * @property {number|boolean} [is_favorite]
 */

/**
 * @typedef {Object} NoteFilters
 * @property {string} [search]
 * @property {string} [pinned]
 * @property {string} [favorite]
 * @property {string} [category]
 * @property {string} [tag]
 * @property {string} [sort]
 */

/**
 * @typedef {Object} PaginationMeta
 * @property {number} page
 * @property {number} limit
 * @property {number} total
 * @property {number} totalPages
 */

/**
 * Asserts note exists and belongs to user.
 * @param {import('../models/notesModel').NoteRow|null} note
 * @param {number} userId
 * @returns {void}
 */
function assertOwnership(note, userId) {
  if (!note || note.user_id !== userId) {
    const error = new Error('Note not found');
    /** @type {any} */ (error).statusCode = 404;
    /** @type {any} */ (error).code = 'NOTE_NOT_FOUND';
    /** @type {any} */ (error).isOperational = true;
    throw error;
  }
}

/**
 * Normalizes tags input into comma-separated string.
 * @param {string|string[]} tags
 * @returns {string}
 */
function normalizeTags(tags) {
  if (!tags) return '';
  const raw = Array.isArray(tags) ? tags.join(', ') : String(tags);
  return sanitizePlainText(raw).slice(0, 255);
}

/**
 * Converts boolean, numeric, or string flag ('true'/'false'/'1'/'0') to 0 or 1.
 * @param {boolean|number|string|undefined} value
 * @returns {number}
 */
function toFlag(value) {
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'false' || normalized === '0' || normalized === '') return 0;
    if (normalized === 'true' || normalized === '1') return 1;
  }
  return value ? 1 : 0;
}

/**
 * Creates a new note for the authenticated user.
 * @param {number} userId
 * @param {NotePayload} payload
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function createNote(userId, { title, content, category, tags, is_pinned, is_favorite }) {
  try {
    const cleanTitle = sanitizePlainText(title);
    if (!cleanTitle) {
      const error = new Error('Title is required and must contain readable text');
      /** @type {any} */ (error).statusCode = 400;
      /** @type {any} */ (error).code = 'VALIDATION_ERROR';
      /** @type {any} */ (error).isOperational = true;
      throw error;
    }
    const cleanContent = sanitizeRichContent(content || '');

    /** @type {any} */
    const createPayload = {
      user_id: userId,
      title: cleanTitle,
      content: cleanContent,
      is_pinned: toFlag(is_pinned),
    };

    if (category !== undefined) {
      createPayload.category = sanitizePlainText(category) || 'General';
    }
    if (tags !== undefined) {
      createPayload.tags = normalizeTags(tags);
    }
    if (is_favorite !== undefined) {
      createPayload.is_favorite = toFlag(is_favorite);
    }

    return await notesModel.create(createPayload);
  } catch (err) {
    throw err;
  }
}

/**
 * Retrieves paginated notes for a user directly from SQL storage bounds.
 * @param {number} userId
 * @param {NoteFilters} [filters={}]
 * @param {string|number} [page=1]
 * @param {string|number} [limit=DEFAULT_LIMIT]
 * @returns {Promise<{ items: import('../models/notesModel').NoteRow[], pagination: PaginationMeta }>}
 */
async function getPaginatedNotesByUser(userId, filters = {}, page = 1, limit = DEFAULT_LIMIT) {
  try {
    const parsedLimit = limit
      ? Math.max(1, Math.min(MAX_LIMIT, parseInt(String(limit), 10) || DEFAULT_LIMIT))
      : DEFAULT_LIMIT;
    const parsedPage = Math.max(1, parseInt(String(page), 10) || 1);

    const total = await notesModel.countByUser(userId, filters);
    const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
    const safePage = Math.min(parsedPage, totalPages);

    const items = await notesModel.findAllByUser(userId, {
      ...filters,
      page: safePage,
      limit: parsedLimit,
    });

    return {
      items,
      pagination: {
        page: safePage,
        limit: parsedLimit,
        total,
        totalPages,
      },
    };
  } catch (err) {
    throw err;
  }
}

/**
 * Retrieves bounded notes for a user.
 * @param {number} userId
 * @param {NoteFilters & { page?: number, limit?: number }} [filters={}]
 * @returns {Promise<import('../models/notesModel').NoteRow[]>}
 */
async function getNotesByUser(userId, filters = {}) {
  try {
    return await notesModel.findAllByUser(userId, filters);
  } catch (err) {
    throw err;
  }
}

/**
 * Paginates an in-memory note list (kept for backwards compatibility).
 * @param {Array<object>} notes
 * @param {string|number} [page=1]
 * @param {string|number} [limit=DEFAULT_LIMIT]
 * @returns {{ items: Array<object>, pagination: PaginationMeta }}
 */
function paginateNotes(notes, page, limit) {
  const list = Array.isArray(notes) ? notes : [];
  const total = list.length;

  const parsedPage = Math.max(1, parseInt(String(page), 10) || 1);
  const parsedLimit = limit ? Math.max(1, Math.min(MAX_LIMIT, parseInt(String(limit), 10) || 10)) : total || 10;
  const totalPages = Math.max(1, Math.ceil(total / parsedLimit));
  const safePage = Math.min(parsedPage, totalPages);

  const startIndex = (safePage - 1) * parsedLimit;
  const items = limit ? list.slice(startIndex, startIndex + parsedLimit) : list;

  return {
    items,
    pagination: {
      page: safePage,
      limit: parsedLimit,
      total,
      totalPages,
    },
  };
}

/**
 * Gets a single note by id ensuring ownership.
 * @param {number|string} noteId
 * @param {number} userId
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function getNoteById(noteId, userId) {
  try {
    const note = await notesModel.findById(noteId, userId);
    assertOwnership(note, userId);
    return /** @type {import('../models/notesModel').NoteRow} */ (note);
  } catch (err) {
    throw err;
  }
}

/**
 * Updates an existing note.
 * @param {number|string} noteId
 * @param {number} userId
 * @param {Partial<NotePayload>} payload
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function updateNote(noteId, userId, { title, content, category, tags, is_pinned, is_favorite }) {
  try {
    const note = await notesModel.findById(noteId, userId);
    assertOwnership(note, userId);

    /** @type {Record<string, unknown>} */
    const fields = {};

    if (title !== undefined) {
      const cleanTitle = sanitizePlainText(title);
      if (!cleanTitle) {
        const error = new Error('Title cannot be empty');
        /** @type {any} */ (error).statusCode = 400;
        /** @type {any} */ (error).code = 'VALIDATION_ERROR';
        /** @type {any} */ (error).isOperational = true;
        throw error;
      }
      fields.title = cleanTitle;
    }

    if (content !== undefined) {
      fields.content = sanitizeRichContent(content);
    }

    if (category !== undefined) {
      fields.category = sanitizePlainText(category) || 'General';
    }

    if (tags !== undefined) {
      fields.tags = normalizeTags(tags);
    }

    if (is_pinned !== undefined) {
      fields.is_pinned = toFlag(is_pinned);
    }

    if (is_favorite !== undefined) {
      fields.is_favorite = toFlag(is_favorite);
    }

    return await notesModel.update(noteId, userId, fields);
  } catch (err) {
    throw err;
  }
}

/**
 * Deletes a note by id ensuring ownership.
 * @param {number|string} noteId
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function deleteNote(noteId, userId) {
  try {
    const note = await notesModel.findById(noteId, userId);
    assertOwnership(note, userId);
    await notesModel.deleteById(noteId, userId);
  } catch (err) {
    throw err;
  }
}

module.exports = {
  createNote,
  getNotesByUser,
  getPaginatedNotesByUser,
  paginateNotes,
  getNoteById,
  updateNote,
  deleteNote,
};
