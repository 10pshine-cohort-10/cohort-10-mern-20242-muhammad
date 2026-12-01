'use strict';

const notesModel = require('../models/notesModel');
const { sanitizePlainText, sanitizeRichContent } = require('../utils/sanitize');
const AppError = require('../utils/AppError');

const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 100;

/**
 * @typedef {Object} NotePayload
 * @property {string} title
 * @property {string} [content]
 * @property {string} [category]
 * @property {string|string[]} [tags]
 * @property {number|boolean|string} [is_pinned]
 * @property {number|boolean|string} [is_favorite]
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
    throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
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
      throw new AppError('Title is required and must contain readable text', 400, 'VALIDATION_ERROR');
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
 * Paginates an in-memory note list.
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
        throw new AppError('Title cannot be empty', 400, 'VALIDATION_ERROR');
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

/**
 * Build a minimal valid single-page PDF buffer from plain text lines.
 * @param {string} title
 * @param {string} bodyText
 * @returns {Buffer}
 */
function buildSimplePdfBuffer(title, bodyText) {
  const escapePdfText = (str) =>
    String(str).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const rawLines = [title, '', ...String(bodyText || '').split(/\r?\n/)];
  const lines = rawLines.slice(0, 45).map((line) => line.slice(0, 95));

  const streamOps = ['BT', '/F1 12 Tf', '50 750 Td', '16 TL'];
  lines.forEach((line, idx) => {
    const safeLine = escapePdfText(line);
    streamOps.push(idx === 0 ? `(${safeLine}) Tj` : `T* (${safeLine}) Tj`);
  });
  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj\n',
    `4 0 obj << /Length ${Buffer.byteLength(contentStream, 'utf8')} >> stream\n${contentStream}\nendstream endobj\n`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }
  const xrefStart = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

/**
 * Export an owned note as txt, md, or pdf buffer.
 * @param {number|string} noteId
 * @param {number} userId
 * @param {string} [format='txt']
 * @returns {Promise<{ buffer: Buffer, contentType: string, filename: string }>}
 */
async function exportNote(noteId, userId, format = 'txt') {
  try {
    const note = await getNoteById(noteId, userId);
    const normalizedFormat = String(format || 'txt').toLowerCase();
    const safeBaseName =
      note.title
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/\s+/g, '-')
        .toLowerCase() || `note-${note.id}`;
    const plainBody = note.content_text || notesModel.stripHtml(note.content);

    if (normalizedFormat === 'pdf') {
      return {
        buffer: buildSimplePdfBuffer(note.title, plainBody),
        contentType: 'application/pdf',
        filename: `${safeBaseName}.pdf`,
      };
    }

    if (normalizedFormat === 'md') {
      const mdContent = `# ${note.title}\n\n${plainBody}\n`;
      return {
        buffer: Buffer.from(mdContent, 'utf8'),
        contentType: 'text/markdown;charset=utf-8',
        filename: `${safeBaseName}.md`,
      };
    }

    const txtContent = `${note.title}\n${'='.repeat(note.title.length)}\n\n${plainBody}\n`;
    return {
      buffer: Buffer.from(txtContent, 'utf8'),
      contentType: 'text/plain;charset=utf-8',
      filename: `${safeBaseName}.txt`,
    };
  } catch (err) {
    throw err;
  }
}

/**
 * Import a note from uploaded text/markdown filename and content.
 * @param {number} userId
 * @param {{ filename?: string, content?: string }} payload
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function importNote(userId, { filename, content }) {
  try {
    if (typeof content !== 'string' || !content.trim()) {
      throw new AppError('Imported file content cannot be empty', 400, 'VALIDATION_ERROR');
    }
    const baseName = typeof filename === 'string' && filename.trim()
      ? filename.trim().replace(/\.[^.]+$/, '')
      : 'Imported Note';
    const cleanTitle = sanitizePlainText(baseName) || 'Imported Note';
    const htmlContent = `<p>${sanitizePlainText(content).replace(/\r?\n/g, '</p><p>')}</p>`;
    return await createNote(userId, {
      title: cleanTitle,
      content: htmlContent,
      category: 'General',
    });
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
  exportNote,
  importNote,
};
