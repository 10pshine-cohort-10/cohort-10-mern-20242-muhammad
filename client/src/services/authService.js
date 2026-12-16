import api from './api';

/**
 * @typedef {Object} AuthUser
 * @property {number} id
 * @property {string} [name]
 * @property {string} username
 * @property {string} email
 */

/**
 * @template T
 * @typedef {import('axios').AxiosResponse<{ success: boolean, message: string, data: T }>} ApiEnvelope
 */

/**
 * @typedef {Object} RegisterRequest
 * @property {string} [name]
 * @property {string} [username]
 * @property {string} email
 * @property {string} password
 */

/**
 * @typedef {Object} LoginRequest
 * @property {string} email
 * @property {string} password
 */

/**
 * @typedef {Object} UpdateProfileRequest
 * @property {string} [username]
 * @property {string} [email]
 * @property {string} [currentPassword]
 * @property {string} [newPassword]
 */

/**
 * @typedef {Object} ChangePasswordRequest
 * @property {string} currentPassword
 * @property {string} newPassword
 */

/**
 * @param {RegisterRequest} data
 * @returns {Promise<ApiEnvelope<{ user: AuthUser }>>}
 */
export const register = (data) => api.post('/auth/register', data);

/**
 * @param {LoginRequest} data
 * @returns {Promise<ApiEnvelope<{ user: AuthUser }>>}
 */
export const login = (data) => api.post('/auth/login', data);

/**
 * @returns {Promise<ApiEnvelope<null>>}
 */
export const logout = () => api.post('/auth/logout');

/**
 * @returns {Promise<ApiEnvelope<{ user: AuthUser }>>}
 */
export const getMe = () => api.get('/auth/me');

/**
 * @returns {Promise<ApiEnvelope<{ user: AuthUser }>>}
 */
export const getProfile = () => api.get('/users/profile');

/**
 * @param {UpdateProfileRequest} data
 * @returns {Promise<ApiEnvelope<{ user: AuthUser }>>}
 */
export const updateProfile = (data) => api.put('/users/profile', data);

/**
 * @param {ChangePasswordRequest} data
 * @returns {Promise<ApiEnvelope<null>>}
 */
export const changePassword = (data) => api.put('/users/change-password', data);
