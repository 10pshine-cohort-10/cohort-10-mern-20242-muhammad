'use strict';

const path = require('path');
const PDFDocument = require('pdfkit');
const notesModel = require('../models/notesModel');
const { sanitizePlainText, sanitizeRichContent, decodeHtmlEntities } = require('../utils/sanitize');
const { parseImportedFile } = require('../utils/importer');
const { emitNoteEvent } = require('../utils/realtime');
const AppError = require('../utils/AppError');

const FONT_REGULAR_PATH = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
const FONT_BOLD_PATH = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf');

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
 * @property {number|string} [expected_revision]
 * @property {number|boolean} [expected_is_pinned]
 * @property {number|boolean} [expected_is_favorite]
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
 * @typedef {Object} CreateNoteInput
 * @property {number} user_id
 * @property {string} title
 * @property {string} content
 * @property {string} [category]
 * @property {string} [tags]
 * @property {number} is_pinned
 * @property {number} [is_favorite]
 */

/**
 * Creates a new note for the authenticated user.
 * @param {number} userId
 * @param {NotePayload} payload
 * @param {{ preSanitized?: boolean }} [options]
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function createNote(userId, { title, content, category, tags, is_pinned, is_favorite }, options = {}) {
  try {
    const cleanTitle = options.preSanitized ? String(title || '').trim() : sanitizePlainText(title);
    if (!cleanTitle) {
      throw new AppError('Title is required and must contain readable text', 400, 'VALIDATION_ERROR');
    }
    const cleanContent = options.preSanitized ? String(content || '') : sanitizeRichContent(content || '');

    /** @type {CreateNoteInput} */
    const createPayload = {
      user_id: userId,
      title: cleanTitle,
      content: cleanContent,
      is_pinned: toFlag(is_pinned),
    };

    if (category !== undefined) {
      createPayload.category = options.preSanitized
        ? String(category || 'General').trim() || 'General'
        : sanitizePlainText(category) || 'General';
    }
    if (tags !== undefined) {
      createPayload.tags = options.preSanitized
        ? String(tags || '').trim().slice(0, 255)
        : normalizeTags(tags);
    }
    if (is_favorite !== undefined) {
      createPayload.is_favorite = toFlag(is_favorite);
    }

    const note = await notesModel.create(createPayload);
    emitNoteEvent(userId, 'note:created', { note });
    return note;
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
async function updateNote(noteId, userId, { title, content, category, tags, is_pinned, is_favorite, expected_revision, expected_is_pinned, expected_is_favorite }) {
  try {
    const note = await notesModel.findById(noteId, userId);
    assertOwnership(note, userId);
    const existingNote = /** @type {import('../models/notesModel').NoteRow} */ (note);

    /** @type {Record<string, unknown>} */
    const fields = {};

    if (title !== undefined) {
      const trimmedTitle = String(title).trim();
      if (trimmedTitle === existingNote.title && trimmedTitle) {
        fields.title = existingNote.title;
      } else {
        const cleanTitle = sanitizePlainText(title);
        if (!cleanTitle) {
          throw new AppError('Title cannot be empty', 400, 'VALIDATION_ERROR');
        }
        fields.title = cleanTitle;
      }
    }

    if (content !== undefined) {
      fields.content = sanitizeRichContent(content);
    }

    if (category !== undefined) {
      const trimmedCategory = String(category).trim();
      fields.category = trimmedCategory === existingNote.category
        ? existingNote.category
        : sanitizePlainText(category) || 'General';
    }

    if (tags !== undefined) {
      const rawTags = Array.isArray(tags) ? tags.join(', ') : String(tags);
      fields.tags = rawTags.trim() === existingNote.tags
        ? existingNote.tags
        : normalizeTags(tags);
    }

    if (is_pinned !== undefined) {
      fields.is_pinned = toFlag(is_pinned);
    }

    if (is_favorite !== undefined) {
      fields.is_favorite = toFlag(is_favorite);
    }

    const expectedFlags = {
      ...(expected_is_pinned === undefined ? {} : { is_pinned: toFlag(expected_is_pinned) }),
      ...(expected_is_favorite === undefined ? {} : { is_favorite: toFlag(expected_is_favorite) }),
    };
    const updatedNote = await notesModel.update(
      noteId,
      userId,
      fields,
      expected_revision === undefined ? undefined : Number(expected_revision),
      expectedFlags
    );
    emitNoteEvent(userId, 'note:updated', { note: updatedNote });
    return updatedNote;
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
    emitNoteEvent(userId, 'note:deleted', { noteId: Number(noteId) });
  } catch (err) {
    throw err;
  }
}

/**
 * Build a Unicode-capable multi-page PDF buffer with automatic line wrapping.
 * @param {string} title
 * @param {string} bodyText
 * @returns {Promise<Buffer>}
 */
function buildPdfBuffer(title, bodyText) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 50, size: 'LETTER' });
      /** @type {Buffer[]} */
      const chunks = [];
      doc.on(
        'data',
        /** @param {Buffer} chunk */
        (chunk) => chunks.push(chunk)
      );
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.registerFont('DejaVu', path.resolve(FONT_REGULAR_PATH));
      doc.registerFont('DejaVu-Bold', path.resolve(FONT_BOLD_PATH));

      doc.font('DejaVu-Bold').fontSize(16).text(String(title || ''), {
        align: 'left',
      });
      doc.moveDown(0.75);
      doc.font('DejaVu').fontSize(11).text(String(bodyText || ''), {
        align: 'left',
        lineGap: 4,
      });

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * @typedef {Object} ExportSegment
 * @property {boolean} isPre
 * @property {string} text
 */

/**
 * Convert stored note HTML to plain text for export, preserving line/paragraph breaks
 * and preformatted whitespace, and stripping tags before decoding entities.
 * @param {string} html
 * @returns {string}
 */
function htmlToExportText(html) {
  if (!html) return '';
  const parts = String(html).split(/(<pre\b[^>]*>[\s\S]*?<\/pre>)/gi).filter(Boolean);
  /** @type {ExportSegment[]} */
  const segments = parts.map((part) => {
    const isPre = /^<pre\b[^>]*>[\s\S]*<\/pre>$/i.test(part);
    if (isPre) {
      const preText = decodeHtmlEntities(
        part.replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]*>/g, '')
      );
      return { isPre: true, text: preText };
    }
    const withBreaks = part
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|div|h[1-6]|li|blockquote)>/gi, '\n');
    const plainText = decodeHtmlEntities(withBreaks.replace(/<[^>]*>/g, '')).replace(
      /\n{3,}/g,
      '\n\n'
    );
    return { isPre: false, text: plainText };
  });

  if (segments.length > 0 && !segments[0].isPre) {
    segments[0].text = segments[0].text.replace(/^\s+/, '');
  }
  if (segments.length > 0 && !segments[segments.length - 1].isPre) {
    segments[segments.length - 1].text = segments[segments.length - 1].text.replace(/\s+$/, '');
  }

  /** @type {ExportSegment[]} */
  const nonEmptySegments = segments.filter(
    /**
     * @param {ExportSegment} s
     * @returns {boolean}
     */
    (s) => s.text.length > 0
  );
  return nonEmptySegments.reduce(
    /**
     * @param {string} acc
     * @param {ExportSegment} seg
     * @param {number} idx
     * @returns {string}
     */
    (acc, seg, idx) => {
      if (idx === 0) return seg.text;
      const needsSeparator = !acc.endsWith('\n') && !seg.text.startsWith('\n');
      return needsSeparator ? `${acc}\n${seg.text}` : `${acc}${seg.text}`;
    },
    ''
  );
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
    const plainBody = note.content ? htmlToExportText(note.content) : (note.content_text || '');

    if (normalizedFormat === 'pdf') {
      const pdfBuffer = await buildPdfBuffer(note.title, plainBody);
      return {
        buffer: pdfBuffer,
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
 * @param {{ literal?: boolean }} [options]
 * @returns {Promise<import('../models/notesModel').NoteRow>}
 */
async function importNote(userId, { filename, content }, options = {}) {
  try {
    if (typeof content !== 'string' || !content.trim()) {
      throw new AppError('Imported content is required', 400, 'VALIDATION_ERROR');
    }
    if (filename !== undefined && filename !== null && typeof filename !== 'string') {
      throw new AppError('Imported filename must be a string', 400, 'VALIDATION_ERROR');
    }
    const parsed = parseImportedFile({
      filename: filename || '',
      content,
      literal: Boolean(options.literal),
    });
    return await createNote(
      userId,
      {
        title: parsed.title,
        content: parsed.content,
        category: parsed.category,
        tags: parsed.tags,
      },
      { preSanitized: true }
    );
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
