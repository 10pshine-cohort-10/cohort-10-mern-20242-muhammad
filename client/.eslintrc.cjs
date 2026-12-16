/**
 * @typedef {Object} EslintConfig
 * @property {Record<string, boolean>} env
 * @property {string[]} extends
 * @property {{ ecmaFeatures?: Record<string, boolean>, ecmaVersion?: string | number, sourceType?: string }} parserOptions
 * @property {string[]} plugins
 * @property {Record<string, unknown>} settings
 * @property {Record<string, string | [string, Record<string, unknown>]>} rules
 */

/** @type {EslintConfig} */
module.exports = {
  env: {
    browser: true,
    es2021: true,
    jest: true,
  },
  extends: [
    'eslint:recommended',
    'plugin:react/recommended',
    'plugin:react-hooks/recommended',
  ],
  parserOptions: {
    ecmaFeatures: {
      jsx: true,
    },
    ecmaVersion: 'latest',
    sourceType: 'module',
  },
  plugins: ['react', 'react-hooks'],
  settings: {
    react: {
      version: 'detect',
    },
  },
  rules: {
    'react/react-in-jsx-scope': 'off',
    'react/prop-types': 'off',
    'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
};

