'use strict';

const AppError = require('../utils/AppError');
const authService = require('../services/authService');

/**
 * Protect routes by verifying the JWT cookie.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {Promise<void>}
 */
async function protect(req, res, next) {
  const token = req.cookies && req.cookies.token;

  if (!token) {
    return next(new AppError('Authentication required', 401, 'MISSING_TOKEN'));
  }

  try {
    const decoded = /** @type {{userId: number, email: string}} */ (authService.verifyToken(token));
    req.user = { userId: decoded.userId, email: decoded.email };
    next();
  } catch (err) {
    if (err && typeof err === 'object' && 'name' in err && err.name === 'TokenExpiredError') {
      return next(new AppError('Token expired', 401, 'TOKEN_EXPIRED'));
    }
    return next(new AppError('Invalid token', 401, 'INVALID_TOKEN'));
  }
}

module.exports = { protect };
