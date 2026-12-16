'use strict';

const { query } = require('../config/db');

/**
 * @typedef {Object} UserSummaryRow
 * @property {number} id
 * @property {string} name
 * @property {string} username
 * @property {string} email
 */

/**
 * @typedef {UserSummaryRow & { created_at: Date|string, updated_at: Date|string }} UserRow
 */

/**
 * @typedef {UserRow & { password_hash: string }} UserCredentialRow
 */

/**
 * Find a user by email, including password_hash for auth.
 * @param {string} email
 * @returns {Promise<UserCredentialRow|null>}
 */
async function findByEmail(email) {
  try {
    const [rows] = await query(
      'SELECT id, name, username, email, password_hash, created_at, updated_at FROM users WHERE email = ? LIMIT 1',
      [email]
    );
    const users = /** @type {UserCredentialRow[]} */ (/** @type {unknown} */ (rows));
    return users[0] || null;
  } catch (err) {
    throw err;
  }
}

/**
 * Find a user by username (without password_hash).
 * @param {string} username
 * @returns {Promise<UserSummaryRow|null>}
 */
async function findByUsername(username) {
  try {
    const [rows] = await query(
      'SELECT id, name, username, email FROM users WHERE username = ? LIMIT 1',
      [username]
    );
    const users = /** @type {UserSummaryRow[]} */ (/** @type {unknown} */ (rows));
    return users[0] || null;
  } catch (err) {
    throw err;
  }
}

/**
 * Find a user by ID (without password_hash).
 * @param {number|string} id
 * @returns {Promise<UserRow|null>}
 */
async function findById(id) {
  try {
    const [rows] = await query(
      'SELECT id, name, username, email, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    const users = /** @type {UserRow[]} */ (/** @type {unknown} */ (rows));
    return users[0] || null;
  } catch (err) {
    throw err;
  }
}

/**
 * Find a user by ID, including password_hash for credential checks.
 * @param {number|string} id
 * @returns {Promise<UserCredentialRow|null>}
 */
async function findByIdWithPassword(id) {
  try {
    const [rows] = await query(
      'SELECT id, name, username, email, password_hash, created_at, updated_at FROM users WHERE id = ? LIMIT 1',
      [id]
    );
    const users = /** @type {UserCredentialRow[]} */ (/** @type {unknown} */ (rows));
    return users[0] || null;
  } catch (err) {
    throw err;
  }
}

/**
 * Create a new user.
 * @param {{ name?: string, username?: string, email: string, password_hash: string }} data
 * @returns {Promise<{ id: number, name: string, username: string, email: string }>}
 */
async function create({ name, username, email, password_hash }) {
  try {
    const finalUsername = username || email.split('@')[0];
    const finalName = name || finalUsername;
    const [result] = await query(
      'INSERT INTO users (name, username, email, password_hash) VALUES (?, ?, ?, ?)',
      [finalName, finalUsername, email, password_hash]
    );
    const header = /** @type {import('mysql2/promise').ResultSetHeader} */ (result);
    return { id: header.insertId, name: finalName, username: finalUsername, email };
  } catch (err) {
    throw err;
  }
}

/**
 * @typedef {Object} UpdateProfileData
 * @property {string | null} username
 * @property {string | null} email
 */

/**
 * Update user profile (username and/or email).
 * Pass null for a field to retain its current database value (via COALESCE).
 * @param {number|string} id
 * @param {UpdateProfileData} data
 * @param {import('mysql2/promise').PoolConnection | null} [connection=null]
 * @returns {Promise<void>}
 */
async function updateProfile(id, { username, email }, connection = null) {
  try {
    const sql =
      'UPDATE users SET username = COALESCE(?, username), email = COALESCE(?, email), updated_at = NOW() WHERE id = ?';
    const params = [username ?? null, email ?? null, id];
    if (connection) {
      await connection.execute(sql, params);
    } else {
      await query(sql, params);
    }
  } catch (err) {
    throw err;
  }
}

/**
 * Update user password hash.
 * @param {number|string} id
 * @param {string} password_hash
 * @param {import('mysql2/promise').PoolConnection | null} [connection=null]
 * @returns {Promise<void>}
 */
async function updatePassword(id, password_hash, connection = null) {
  try {
    const sql = 'UPDATE users SET password_hash = ?, updated_at = NOW() WHERE id = ?';
    const params = [password_hash, id];
    if (connection) {
      await connection.execute(sql, params);
    } else {
      await query(sql, params);
    }
  } catch (err) {
    throw err;
  }
}

module.exports = {
  findByEmail,
  findByUsername,
  findById,
  findByIdWithPassword,
  create,
  updateProfile,
  updatePassword,
};
