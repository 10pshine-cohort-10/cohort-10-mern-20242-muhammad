'use strict';

const userModel = require('../models/userModel');
const authService = require('../services/authService');
const db = require('../config/db');
const AppError = require('../utils/AppError');
const logger = require('../config/logger');

/**
 * @typedef {Object} AuthenticatedUser
 * @property {number} userId
 * @property {string} email
 */

/**
 * @typedef {import('express').Request & { user: AuthenticatedUser }} AuthenticatedRequest
 */

/**
 * Verify currentPassword against stored password_hash.
 * @param {string|undefined} currentPassword
 * @param {string} passwordHash
 * @returns {Promise<void>}
 */
async function assertCurrentPassword(currentPassword, passwordHash) {
  try {
    if (!currentPassword) {
      throw new AppError(
        'Current password is required to change email or password',
        400,
        'PASSWORD_REQUIRED'
      );
    }
    const isValid = await authService.verifyPassword(currentPassword, passwordHash);
    if (!isValid) {
      throw new AppError('Current password is incorrect', 400, 'INVALID_PASSWORD');
    }
  } catch (err) {
    throw err;
  }
}

/**
 * Hash and save a new password after ensuring it differs from currentPassword.
 * @param {number} userId
 * @param {string} currentPassword
 * @param {string} newPassword
 * @param {import('mysql2/promise').PoolConnection|null} [connection=null]
 * @returns {Promise<void>}
 */
async function applyNewPassword(userId, currentPassword, newPassword, connection = null) {
  try {
    if (currentPassword === newPassword) {
      throw new AppError(
        'New password must be different from current password',
        400,
        'SAME_PASSWORD'
      );
    }
    const newHash = await authService.hashPassword(newPassword);
    await userModel.updatePassword(userId, newHash, connection);
  } catch (err) {
    throw err;
  }
}

/**
 * Ensure new email is not already taken by another user.
 * @param {string} email
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function assertEmailAvailable(email, userId) {
  try {
    const existingEmailUser = await userModel.findByEmail(email);
    if (existingEmailUser && existingEmailUser.id !== userId) {
      throw new AppError('Email already in use', 409, 'DUPLICATE_ENTRY');
    }
  } catch (err) {
    throw err;
  }
}

/**
 * Ensure new username is not already taken by another user.
 * @param {string} username
 * @param {number} userId
 * @returns {Promise<void>}
 */
async function assertUsernameAvailable(username, userId) {
  try {
    const existingNameUser = await userModel.findByUsername(username);
    if (existingNameUser && existingNameUser.id !== userId) {
      throw new AppError('Username already taken', 409, 'DUPLICATE_ENTRY');
    }
  } catch (err) {
    throw err;
  }
}

/**
 * GET /api/users/profile
 * @param {AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function getProfile(req, res, next) {
  try {
    const user = await userModel.findById(req.user.userId);
    if (!user) {
      return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
    }
    logger.debug({ event: 'user.profile.get', userId: req.user.userId }, 'User profile retrieved');
    return res.json({
      success: true,
      message: 'Profile retrieved successfully',
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * @typedef {Object} UpdateProfileBody
 * @property {string} [username]
 * @property {string} [email]
 * @property {string} [currentPassword]
 * @property {string} [newPassword]
 */

/**
 * PUT /api/users/profile
 * @param {import('express').Request<{}, {}, UpdateProfileBody> & { user: AuthenticatedUser }} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function updateProfile(req, res, next) {
  try {
    /** @type {UpdateProfileBody} */
    const { username, email, currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    // Load credential record by stable userId (not token email, which may be stale after email change)
    const user = await userModel.findByIdWithPassword(userId);
    if (!user) {
      return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
    }

    const isEmailChanging = Boolean(email && email.toLowerCase() !== user.email.toLowerCase());
    const isPasswordChanging = Boolean(newPassword);

    if (isEmailChanging || isPasswordChanging) {
      await assertCurrentPassword(currentPassword, user.password_hash);
    }

    // Validate new password BEFORE writing any profile changes
    if (isPasswordChanging && currentPassword === newPassword) {
      return next(
        new AppError(
          'New password must be different from current password',
          400,
          'SAME_PASSWORD'
        )
      );
    }

    if (isEmailChanging) {
      await assertEmailAvailable(/** @type {string} */ (email), userId);
    }

    if (username && username !== user.username) {
      await assertUsernameAvailable(/** @type {string} */ (username), userId);
    }

    let newHash = null;
    if (isPasswordChanging) {
      newHash = await authService.hashPassword(/** @type {string} */ (newPassword));
    }

    // Atomically execute profile update and password update within a single transaction
    // Pass null for omitted fields — COALESCE in SQL retains the current DB value
    /** @type {{ username: string | null, email: string | null }} */
    const profilePayload = {
      username: username || null,
      email: isEmailChanging ? /** @type {string} */ (email) : null,
    };

    await db.transaction(
      /**
       * @param {import('mysql2/promise').PoolConnection} conn
       * @returns {Promise<void>}
       */
      async (conn) => {
        try {
          await userModel.updateProfile(userId, profilePayload, conn);

          if (isPasswordChanging && newHash) {
            await userModel.updatePassword(userId, newHash, conn);
          }
        } catch (err) {
          throw err;
        }
      }
    );
    const updatedUser = await userModel.findById(userId);
    logger.info({ event: 'user.profile.updated', userId }, 'User profile updated successfully');
    return res.json({
      success: true,
      message: 'Profile updated successfully',
      data: { user: updatedUser },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PUT /api/users/change-password
 * @param {AuthenticatedRequest} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<import('express').Response | void>}
 */
async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const userId = req.user.userId;

    // Load credential record by stable userId (not token email, which may be stale)
    const user = await userModel.findByIdWithPassword(userId);
    if (!user) {
      return next(new AppError('User not found', 404, 'USER_NOT_FOUND'));
    }

    await assertCurrentPassword(currentPassword, user.password_hash);
    await applyNewPassword(userId, currentPassword, newPassword);

    logger.info({ event: 'user.password.changed', userId }, 'User password changed successfully');

    return res.json({
      success: true,
      message: 'Password changed successfully',
      data: null,
    });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  assertCurrentPassword,
  applyNewPassword,
  assertEmailAvailable,
  assertUsernameAvailable,
};
