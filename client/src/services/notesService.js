import api from './api';

/**
 * @typedef {Object} NoteItem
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
 * @property {string} created_at
 * @property {string} updated_at
 */

/**
 * @typedef {Object} PaginationMeta
 * @property {number} page
 * @property {number} limit
 * @property {number} total
 * @property {number} totalPages
 */

/**
 * @typedef {Object} NoteListParams
 * @property {string} [search]
 * @property {string} [pinned]
 * @property {string} [favorite]
 * @property {string} [category]
 * @property {string} [tag]
 * @property {string} [sort]
 * @property {number | string} [page]
 * @property {number | string} [limit]
 */

/**
 * @typedef {Object} CreateNoteRequest
 * @property {string} title
 * @property {string} content
 * @property {string} [category]
 * @property {string | string[]} [tags]
 * @property {number | boolean} [is_pinned]
 * @property {number | boolean} [is_favorite]
 */

/**
 * @typedef {Partial<CreateNoteRequest> & { expected_revision?: number, expected_is_pinned?: number, expected_is_favorite?: number }} UpdateNoteRequest
 */

/**
 * @typedef {Object} ImportNoteRequest
 * @property {string} filename
 * @property {string} content
 */

/**
 * @typedef {'txt' | 'md' | 'pdf'} ExportFormat
 */

/**
 * @template T
 * @typedef {import('axios').AxiosResponse<{ success: boolean, message: string, data: T }>} NotesApiEnvelope
 */

/**
 * @param {NoteListParams} [params]
 * @returns {Promise<NotesApiEnvelope<{ notes: NoteItem[], pagination: PaginationMeta }>>}
 */
export const getNotes = (params) => api.get('/notes', { params });

/**
 * @typedef {{ accountBoundCreate: boolean, accountBoundImport: boolean, revisionGuardedUpdates: boolean, conditionalFlagUpdates: boolean }} NotesWriteCapabilities
 * @returns {Promise<NotesWriteCapabilities | null>}
 */
export const getWriteCapabilities = async () => {
  try {
    const response = await api.get('/health');
    const capabilities = response.data?.data?.capabilities;
    if (!capabilities || typeof capabilities !== 'object') return null;
    return {
      accountBoundCreate: capabilities.accountBoundCreate === true,
      accountBoundImport: capabilities.accountBoundImport === true,
      revisionGuardedUpdates: capabilities.revisionGuardedUpdates === true,
      conditionalFlagUpdates: capabilities.conditionalFlagUpdates === true,
    };
  } catch (error) {
    throw error;
  }
};

/**
 * @param {number | string} id
 * @returns {Promise<NotesApiEnvelope<{ note: NoteItem }>>}
 */
export const getNoteById = (id) => api.get(`/notes/${id}`);

/**
 * @param {CreateNoteRequest} data
 * @param {number | string} [expectedUserId]
 * @returns {Promise<NotesApiEnvelope<{ note: NoteItem }>>}
 */
export const createNote = (data, expectedUserId) => expectedUserId === undefined
  ? api.post('/notes', data)
  : api.post('/v2/notes', data, { headers: { 'X-Expected-User-Id': String(expectedUserId) } });

/**
 * @param {number | string} id
 * @param {UpdateNoteRequest} data
 * @returns {Promise<NotesApiEnvelope<{ note: NoteItem }>>}
 */
export const updateNote = (id, data) => data.expected_revision === undefined
  ? api.put(`/notes/${id}`, data)
  : api.put(`/v2/notes/${id}`, data);

/**
 * @param {number | string} id
 * @returns {Promise<NotesApiEnvelope<null>>}
 */
export const deleteNote = (id) => api.delete(`/notes/${id}`);

/**
 * @param {number | string} id
 * @param {ExportFormat} [format='txt']
 * @returns {Promise<import('axios').AxiosResponse<Blob>>}
 */
export const exportNote = (id, format = 'txt') =>
  api.get(`/notes/${id}/export`, { params: { format }, responseType: 'blob' });

/**
 * @param {ImportNoteRequest} data
 * @param {number | string} [expectedUserId]
 * @returns {Promise<NotesApiEnvelope<{ note: NoteItem }>>}
 */
export const importNote = (data, expectedUserId) => expectedUserId === undefined
  ? api.post('/notes/import', data)
  : api.post('/v2/notes/import', data, { headers: { 'X-Expected-User-Id': String(expectedUserId) } });
