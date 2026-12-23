'use strict';

const db = require('../config/db');
const { query } = db;
const { decodeHtmlEntities } = require('../utils/sanitize');
const AppError = require('../utils/AppError');

const MAX_PAGE_LIMIT = 100;
const DEFAULT_PAGE_LIMIT = 50;

/**
 * Strip HTML tags to produce plain text with decoded entities.
 * @param {string} html
 * @returns {string}
 */
function stripHtml(html) {
  if (!html) return '';
  const text = html.replace(/<[^>]*>/g, ' ');
  return decodeHtmlEntities(text).replace(/\s+/g, ' ').trim();
}

const SELECT_COLUMNS =
  'id, user_id, title, content, content_text, category, tags, is_pinned, is_favorite, revision, created_at, updated_at';

/**
 * @typedef {Object} NoteRow
 * @property {number} id
 * @property {number} user_id
 * @property {string} title
 * @property {string} content
 * @property {string} content_text
 * @property {string} category
 * @property {string} tags
 * @property {number} is_pinned
 * @property {number} is_favorite
 * @property {number} revision
 * @property {Date|string} created_at
 * @property {Date|string} updated_at
 */

/**
 * @typedef {Object} NoteFilterOptions
 * @property {string} [search]
 * @property {string} [pinned]
 * @property {string} [favorite]
 * @property {string} [category]
 * @property {string} [tag]
 * @property {string} [sort]
 * @property {number} [page]
 * @property {number} [limit]
 */

/**
 * Escape SQL LIKE wildcard and escape characters (!, %, _).
 * @param {string} value
 * @returns {string}
 */
function escapeLikePattern(value) {
  return value.replace(/[!%_]/g, '!$&');
}

/**
 * Build shared WHERE clause and bind parameters for note queries.
 * @param {number} userId
 * @param {NoteFilterOptions} [options={}]
 * @returns {{ whereSql: string, params: Array<import('mysql2').ExecuteValues> }}
 */
function buildFilterWhere(userId, { search, pinned, favorite, category, tag } = {}) {
  let whereSql = 'WHERE user_id = ?';
  /** @type {Array<import('mysql2').ExecuteValues>} */
  const params = [userId];

  if (search && search.trim()) {
    whereSql += " AND (title LIKE ? ESCAPE '!' OR content_text LIKE ? ESCAPE '!')";
    const searchPattern = `%${escapeLikePattern(search.trim())}%`;
    params.push(searchPattern, searchPattern);
  }

  if (pinned === 'true') {
    whereSql += ' AND is_pinned = 1';
  }

  if (favorite === 'true') {
    whereSql += ' AND is_favorite = 1';
  }

  if (category?.trim()) {
    whereSql += ' AND category = ?';
    params.push(category.trim());
  }

  if (tag?.trim()) {
    whereSql += " AND tags LIKE ? ESCAPE '!'";
    params.push(`%${escapeLikePattern(tag.trim())}%`);
  }

  return { whereSql, params };
}

/**
 * Build ORDER BY clause with deterministic id tie-breaker.
 * @param {string} [sort]
 * @returns {string}
 */
function buildOrderBy(sort) {
  if (sort === 'oldest' || sort === 'updated_asc') {
    return 'ORDER BY is_pinned DESC, updated_at ASC, id ASC';
  }
  if (sort === 'created_desc') {
    return 'ORDER BY is_pinned DESC, created_at DESC, id DESC';
  }
  if (sort === 'created_asc') {
    return 'ORDER BY is_pinned DESC, created_at ASC, id ASC';
  }
  if (sort === 'title') {
    return 'ORDER BY is_pinned DESC, title ASC, id ASC';
  }
  return 'ORDER BY is_pinned DESC, updated_at DESC, id DESC';
}

/**
 * Create a new note and return the full note row atomically within a transaction.
 * @param {{ user_id: number, title: string, content?: string, content_text?: string, category?: string, tags?: string, is_pinned?: number, is_favorite?: number }} data
 * @returns {Promise<NoteRow>}
 */
async function create({
  user_id,
  title,
  content = '',
  content_text,
  category = 'General',
  tags = '',
  is_pinned = 0,
  is_favorite = 0,
}) {
  try {
    const plainText = content_text !== undefined ? content_text : stripHtml(content);
    return await db.transaction(
      /**
       * @param {import('mysql2/promise').PoolConnection} conn
       * @returns {Promise<NoteRow>}
       */
      async (conn) => {
        try {
          const [result] = await conn.execute(
            'INSERT INTO notes (user_id, title, content, content_text, category, tags, is_pinned, is_favorite) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
            [user_id, title, content, plainText, category || 'General', tags || '', is_pinned || 0, is_favorite || 0]
          );
          const insertId = /** @type {import('mysql2/promise').ResultSetHeader} */ (result).insertId;
          const [rows] = await conn.execute(
            `SELECT ${SELECT_COLUMNS} FROM notes WHERE id = ? LIMIT 1`,
            [insertId]
          );
          const noteRows = /** @type {NoteRow[]} */ (rows);
          if (!noteRows[0]) {
            throw new AppError('Failed to retrieve created note', 500, 'SERVER_ERROR');
          }
          return noteRows[0];
        } catch (err) {
          throw err;
        }
      }
    );
  } catch (err) {
    throw err;
  }
}

/**
 * Count total notes matching filters for a user.
 * @param {number} userId
 * @param {NoteFilterOptions} [options={}]
 * @returns {Promise<number>}
 */
async function countByUser(userId, options = {}) {
  try {
    const { whereSql, params } = buildFilterWhere(userId, options);
    const [rows] = await query(`SELECT COUNT(*) AS total FROM notes ${whereSql}`, params);
    const countRows = /** @type {Array<{ total: number }>} */ (rows);
    return Number(countRows[0]?.total || 0);
  } catch (err) {
    throw err;
  }
}

/**
 * Find paginated notes for a user with storage-level LIMIT/OFFSET bounds.
 * @param {number} userId
 * @param {NoteFilterOptions} [options={}]
 * @returns {Promise<NoteRow[]>}
 */
async function findAllByUser(userId, options = {}) {
  try {
    const { sort, page = 1, limit = DEFAULT_PAGE_LIMIT } = options;
    const { whereSql, params } = buildFilterWhere(userId, options);
    const orderBy = buildOrderBy(sort);

    const safeLimit = Math.max(1, Math.min(MAX_PAGE_LIMIT, parseInt(String(limit), 10) || DEFAULT_PAGE_LIMIT));
    const safePage = Math.max(1, parseInt(String(page), 10) || 1);
    const offset = (safePage - 1) * safeLimit;

    const sql = `SELECT ${SELECT_COLUMNS} FROM notes ${whereSql} ${orderBy} LIMIT ${safeLimit} OFFSET ${offset}`;
    const [rows] = await query(sql, params);
    return /** @type {NoteRow[]} */ (rows);
  } catch (err) {
    throw err;
  }
}

/**
 * Find a single note by id and userId.
 * @param {number|string} id
 * @param {number} userId
 * @returns {Promise<NoteRow|null>}
 */
async function findById(id, userId) {
  try {
    const [rows] = await query(
      `SELECT ${SELECT_COLUMNS} FROM notes WHERE id = ? AND user_id = ? LIMIT 1`,
      [id, userId]
    );
    const noteRows = /** @type {NoteRow[]} */ (rows);
    return noteRows[0] || null;
  } catch (err) {
    throw err;
  }
}

/**
 * Update a note dynamically by provided fields within a transaction.
 * @param {number|string} id
 * @param {number} userId
 * @param {Record<string, unknown>} fields
 * @param {number} [expectedRevision]
 * @param {{ is_pinned?: number, is_favorite?: number }} [expectedFlags]
 * @returns {Promise<NoteRow>}
 */
async function update(id, userId, fields, expectedRevision, expectedFlags = {}) {
  try {
    const allowedFields = [
      'title',
      'content',
      'content_text',
      'category',
      'tags',
      'is_pinned',
      'is_favorite',
    ];
    /** @type {string[]} */
    const setClauses = [];
    /** @type {Array<import('mysql2').ExecuteValues>} */
    const params = [];

    const updatedFields = { ...fields };
    if (updatedFields.content !== undefined && updatedFields.content_text === undefined) {
      updatedFields.content_text = stripHtml(String(updatedFields.content));
    }

    for (const field of allowedFields) {
      if (updatedFields[field] !== undefined) {
        setClauses.push(`${field} = ?`);
        params.push(/** @type {import('mysql2').ExecuteValues} */ (updatedFields[field]));
      }
    }

    setClauses.push('updated_at = NOW()');
    setClauses.push('revision = revision + 1');
    params.push(id, userId);
    let whereClause = 'id = ? AND user_id = ?';
    if (expectedRevision !== undefined) {
      whereClause += ' AND revision = ?';
      params.push(expectedRevision);
    }
    for (const [flag, expectedValue] of Object.entries(expectedFlags)) {
      whereClause += ` AND ${flag} = ?`;
      params.push(expectedValue);
    }

    return await db.transaction(
      /**
       * @param {import('mysql2/promise').PoolConnection} conn
       * @returns {Promise<NoteRow>}
       */
      async (conn) => {
        try {
          const [result] = await conn.execute(
            `UPDATE notes SET ${setClauses.join(', ')} WHERE ${whereClause}`,
            params
          );
          const header = /** @type {import('mysql2/promise').ResultSetHeader} */ (result);
          if (header.affectedRows === 0) {
            if (expectedRevision !== undefined || Object.keys(expectedFlags).length > 0) {
              const [existingRows] = await conn.execute(
                'SELECT id FROM notes WHERE id = ? AND user_id = ? LIMIT 1',
                [id, userId]
              );
              if (/** @type {Array<{ id: number }>} */ (existingRows).length === 0) {
                throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
              }
              throw new AppError('This note changed since it was opened. Reload it before saving.', 409, 'NOTE_VERSION_CONFLICT');
            }
            throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
          }

          const [rows] = await conn.execute(
            `SELECT ${SELECT_COLUMNS} FROM notes WHERE id = ? AND user_id = ? LIMIT 1`,
            [id, userId]
          );
          const noteRows = /** @type {NoteRow[]} */ (rows);
          if (!noteRows[0]) {
            throw new AppError('Note not found', 404, 'NOTE_NOT_FOUND');
          }
          return noteRows[0];
        } catch (err) {
          throw err;
        }
      }
    );
  } catch (err) {
    throw err;
  }
}

/**
 * Delete a note by id and userId.
 * @param {number|string} id
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function deleteById(id, userId) {
  try {
    await query('DELETE FROM notes WHERE id = ? AND user_id = ?', [id, userId]);
  } catch (err) {
    throw err;
  }
}

/**
 * Ensure existing notes tables have category, tags, and is_favorite columns
 * before notes routes handle requests. Leaves current-schema tables unchanged.
 * @returns {Promise<void>}
 */
async function ensureNotesSchemaColumns() {
  try {
    const [rows] = await query(
      `SELECT COLUMN_NAME
       FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE()
         AND TABLE_NAME = 'notes'
         AND COLUMN_NAME IN ('category', 'tags', 'is_favorite', 'revision')`,
      []
    );
    const existing = new Set(
      /** @type {Array<{ COLUMN_NAME: string }>} */(rows).map((r) => r.COLUMN_NAME)
    );

    /** @type {Array<{ name: string, ddl: string }>} */
    const requiredColumns = [
      {
        name: 'category',
        ddl: "ALTER TABLE notes ADD COLUMN category VARCHAR(100) NOT NULL DEFAULT 'General'",
      },
      {
        name: 'tags',
        ddl: "ALTER TABLE notes ADD COLUMN tags VARCHAR(255) NOT NULL DEFAULT ''",
      },
      {
        name: 'is_favorite',
        ddl: 'ALTER TABLE notes ADD COLUMN is_favorite TINYINT(1) NOT NULL DEFAULT 0',
      },
      {
        name: 'revision',
        ddl: 'ALTER TABLE notes ADD COLUMN revision INT UNSIGNED NOT NULL DEFAULT 1',
      },
    ];

    for (const col of requiredColumns) {
      if (!existing.has(col.name)) {
        try {
          await query(col.ddl, []);
        } catch (err) {
          /** @type {{ code?: string }} */
          const dbErr = err && typeof err === 'object' ? err : {};
          // Ignore duplicate-column error (e.g. concurrent startup race) and continue
          if (dbErr.code !== 'ER_DUP_FIELDNAME') {
            throw err;
          }
        }
      }
    }

    const [triggers] = await query(
      `SELECT TRIGGER_NAME
       FROM INFORMATION_SCHEMA.TRIGGERS
       WHERE TRIGGER_SCHEMA = DATABASE()
         AND EVENT_OBJECT_TABLE = 'notes'
         AND TRIGGER_NAME = 'notes_revision_guard'`,
      []
    );
    if (/** @type {Array<{ TRIGGER_NAME: string }>} */ (triggers).length === 0) {
      try {
        await db.queryText(
          `CREATE TRIGGER notes_revision_guard BEFORE UPDATE ON notes
           FOR EACH ROW SET NEW.revision = IF(NEW.revision = OLD.revision, OLD.revision + 1, NEW.revision)`
        );
      } catch (err) {
        /** @type {{ code?: string }} */
        const dbErr = err && typeof err === 'object' ? err : {};
        if (dbErr.code !== 'ER_TRG_ALREADY_EXISTS') throw err;
      }
    }
  } catch (err) {
    throw err;
  }
}

/** Verify required schema objects using the serving account without applying DDL.
 * @returns {Promise<void>}
 */
async function verifyNotesSchema() {
  try {
    const [columnRows] = await query(
      `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
       WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notes'
         AND COLUMN_NAME IN ('category', 'tags', 'is_favorite', 'revision')`,
      []
    );
    const columns = new Set(/** @type {Array<{ COLUMN_NAME: string }>} */ (columnRows).map((row) => row.COLUMN_NAME));
    const missing = ['category', 'tags', 'is_favorite', 'revision'].filter((column) => !columns.has(column));
    const [triggerRows] = await query(
      `SELECT TRIGGER_NAME FROM INFORMATION_SCHEMA.TRIGGERS
       WHERE TRIGGER_SCHEMA = DATABASE() AND EVENT_OBJECT_TABLE = 'notes'
         AND TRIGGER_NAME = 'notes_revision_guard'`,
      []
    );
    const triggerExists = /** @type {Array<{ TRIGGER_NAME: string }>} */ (triggerRows).length > 0;
    let canInspectTriggers = triggerExists;
    if (!triggerExists) {
      const [privRows] = await query(
        `SELECT 1 AS has_priv
         FROM INFORMATION_SCHEMA.USER_PRIVILEGES
         WHERE PRIVILEGE_TYPE IN ('TRIGGER', 'SUPER')
         UNION ALL
         SELECT 1 AS has_priv
         FROM INFORMATION_SCHEMA.SCHEMA_PRIVILEGES
         WHERE TABLE_SCHEMA = DATABASE() AND PRIVILEGE_TYPE = 'TRIGGER'
         UNION ALL
         SELECT 1 AS has_priv
         FROM INFORMATION_SCHEMA.TABLE_PRIVILEGES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'notes' AND PRIVILEGE_TYPE = 'TRIGGER'
         LIMIT 1`,
        []
      );
      canInspectTriggers = /** @type {Array<{ has_priv: number }>} */ (privRows).length > 0;
    }

    if (missing.length || (canInspectTriggers && !triggerExists)) {
      throw new Error(`Notes schema is not migrated (missing columns: ${missing.join(', ') || 'none'}; revision trigger: ${triggerExists ? 'present' : 'missing'}). Run npm --prefix server run db:migrate before starting the API.`);
    }
  } catch (err) {
    throw err;
  }
}

module.exports = {
  create,
  countByUser,
  findAllByUser,
  findById,
  update,
  deleteById,
  stripHtml,
  ensureNotesSchemaColumns,
  verifyNotesSchema,
};
