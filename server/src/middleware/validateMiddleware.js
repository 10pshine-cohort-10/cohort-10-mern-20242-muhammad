'use strict';

const { body, query, validationResult } = require('express-validator');

const usernameRule = () =>
  body('username')
    .optional()
    .trim()
    .isLength({ min: 3, max: 50 })
    .withMessage('Username must be between 3 and 50 characters')
    .matches(/^\w+$/)
    .withMessage('Username may only contain letters, numbers, and underscores');

const emailRule = () =>
  body('email')
    .normalizeEmail()
    .isEmail()
    .withMessage('Please provide a valid email address');

// --- Validation rule arrays ---

const registerValidation = [
  usernameRule(),
  body('name')
    .optional()
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage('Name must be between 2 and 100 characters'),
  emailRule(),
  body('password')
    .isString()
    .bail()
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long')
    .custom((value) => Buffer.byteLength(String(value), 'utf8') <= 72)
    .withMessage('Password must not exceed 72 bytes'),
];

const loginValidation = [
  emailRule(),
  body('password')
    .isString()
    .bail()
    .notEmpty()
    .withMessage('Password is required'),
];

const noteValidation = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Title is required')
    .isLength({ max: 255 })
    .withMessage('Title must not exceed 255 characters'),
  body('content').notEmpty().withMessage('Content is required'),
];

/** @type {import('express-validator').ValidationChain[]} */
const updateNoteValidation = [
  body('expected_revision')
    .optional()
    .custom((value) => !Array.isArray(value) && (typeof value === 'string' || typeof value === 'number'))
    .withMessage('Note revision must be a single numeric value')
    .bail()
    .isInt({ min: 1 })
    .withMessage('Note revision must be a positive integer')
    .toInt(),
  body(['expected_is_pinned', 'expected_is_favorite'])
    .optional()
    .custom((value) => !Array.isArray(value) && (typeof value === 'string' || typeof value === 'number'))
    .withMessage('Expected note flags must be a single scalar value')
    .bail()
    .isInt({ min: 0, max: 1 })
    .withMessage('Expected note flags must be 0 or 1')
    .toInt(),
  body('title')
    .optional()
    .trim()
    .notEmpty()
    .withMessage('Title cannot be empty')
    .isLength({ max: 255 })
    .withMessage('Title must not exceed 255 characters'),
  body('content').optional(),
];

/** @type {import('express-validator').ValidationChain[]} */
const noteListValidation = [
  query('search').optional().isString().withMessage('Search must be a single string value'),
  query('pinned').optional().isString().withMessage('Pinned must be a single string value').bail()
    .isIn(['true', 'false']).withMessage('Pinned must be true or false'),
  query('favorite').optional().isString().withMessage('Favorite must be a single string value').bail()
    .isIn(['true', 'false']).withMessage('Favorite must be true or false'),
  query('category').optional().isString().withMessage('Category must be a single string value'),
  query('tag').optional().isString().withMessage('Tag must be a single string value'),
  query('sort').optional().isString().withMessage('Sort must be a single string value').bail()
    .isIn(['newest', 'oldest', 'updated_asc', 'created_desc', 'created_asc', 'title'])
    .withMessage('Sort option is invalid'),
];

const profileValidation = [
  usernameRule(),
  body('email')
    .optional()
    .normalizeEmail()
    .isEmail()
    .withMessage('Please provide a valid email address'),
  body('currentPassword')
    .optional()
    .isString()
    .bail()
    .notEmpty()
    .withMessage('Current password cannot be empty'),
  body('newPassword')
    .optional()
    .isString()
    .bail()
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .custom((value) => Buffer.byteLength(String(value), 'utf8') <= 72)
    .withMessage('New password must not exceed 72 bytes'),
];

const changePasswordValidation = [
  body('currentPassword')
    .isString()
    .bail()
    .notEmpty()
    .withMessage('Current password is required'),
  body('newPassword')
    .isString()
    .bail()
    .isLength({ min: 8 })
    .withMessage('New password must be at least 8 characters long')
    .custom((value) => Buffer.byteLength(String(value), 'utf8') <= 72)
    .withMessage('New password must not exceed 72 bytes'),
];

// --- validate middleware ---

/**
 * Validates request schema and halts if errors exist.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 * @returns {import('express').Response | void}
 */
function validate(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, message: errors.array()[0].msg, code: 'VALIDATION_ERROR' });
  }
  next();
}

module.exports = {
  registerValidation,
  loginValidation,
  noteValidation,
  updateNoteValidation,
  noteListValidation,
  profileValidation,
  changePasswordValidation,
  validate,
};
