import { useState, useCallback, useRef } from 'react';
import * as notesService from '../services/notesService';
import { getErrorMessage } from '../utils/helpers';

/**
 * @typedef {import('../services/notesService').NoteItem} NoteItem
 * @typedef {import('../services/notesService').PaginationMeta} PaginationMeta
 * @typedef {import('../services/notesService').NoteListParams} NoteListParams
 * @typedef {import('../services/notesService').CreateNoteRequest} CreateNoteRequest
 * @typedef {import('../services/notesService').UpdateNoteRequest} UpdateNoteRequest
 * @typedef {import('../services/notesService').ImportNoteRequest} ImportNoteRequest
 */

/**
 * Custom hook for fetching and mutating notes.
 * @returns {{
 *   notes: NoteItem[],
 *   setNotes: React.Dispatch<React.SetStateAction<NoteItem[]>>,
 *   pagination: PaginationMeta,
 *   loading: boolean,
 *   error: string | null,
 *   clearError: () => void,
 *   fetchNotes: (params?: NoteListParams) => Promise<NoteItem[]>,
 *   createNote: (data: CreateNoteRequest, expectedUserId?: number | string) => Promise<NoteItem | undefined>,
 *   updateNote: (id: number | string, data: UpdateNoteRequest) => Promise<NoteItem | undefined>,
 *   deleteNote: (id: number | string) => Promise<void>,
 *   togglePin: (id: number | string, currentPinStatus: boolean | number, expectedRevision: number) => Promise<NoteItem | undefined>,
 *   toggleFavorite: (id: number | string, currentFavoriteStatus: boolean | number, expectedRevision: number) => Promise<NoteItem | undefined>,
 *   importNoteFile: (payload: ImportNoteRequest, expectedUserId?: number | string) => Promise<NoteItem | undefined>,
 * }}
 */
export const useNotes = () => {
  const [notes, setNotes] = useState(/** @type {NoteItem[]} */ ([]));
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [fetchLoading, setFetchLoading] = useState(false);
  const [pendingMutations, setPendingMutations] = useState(0);
  const [error, setError] = useState(/** @type {string | null} */ (null));
  const latestFetchIdRef = useRef(0);
  const loading = fetchLoading || pendingMutations > 0;

  /** @param {NoteListParams} [params] */
  const fetchNotes = useCallback(async (params = {}) => {
    const requestId = ++latestFetchIdRef.current;
    setFetchLoading(true);
    setError(null);
    try {
      const response = await notesService.getNotes(params);
      if (requestId !== latestFetchIdRef.current) return [];
      const data = response?.data?.data?.notes || [];
      if (response?.data?.data?.pagination) {
        setPagination(response.data.data.pagination);
      }
      setNotes(data);
      return data;
    } catch (err) {
      if (requestId === latestFetchIdRef.current) {
        setError(getErrorMessage(err, 'Failed to fetch notes'));
      }
      throw err;
    } finally {
      if (requestId === latestFetchIdRef.current) {
        setFetchLoading(false);
      }
    }
  }, []);

  /** @type {() => void} */
  const clearError = useCallback(() => setError(null), []);

  /** @param {CreateNoteRequest} data @param {number | string} [expectedUserId] */
  const createNote = async (data, expectedUserId) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = expectedUserId === undefined
        ? await notesService.createNote(data)
        : await notesService.createNote(data, expectedUserId);
      return response?.data?.data?.note;
    } catch (error) {
      throw error;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  /** @param {number | string} id @param {UpdateNoteRequest} data */
  const updateNote = async (id, data) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = await notesService.updateNote(id, data);
      return response?.data?.data?.note;
    } catch (error) {
      throw error;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  /** @param {number | string} id */
  const deleteNote = async (id) => {
    setPendingMutations((c) => c + 1);
    try {
      await notesService.deleteNote(id);
    } catch (error) {
      throw error;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  /** @param {number | string} id @param {boolean | number} currentPinStatus @param {number} expectedRevision */
  const togglePin = (id, currentPinStatus, expectedRevision) => {
    if (!Number.isSafeInteger(expectedRevision) || Number(expectedRevision) <= 0) {
      return Promise.reject(new Error('This note does not have a valid revision for conditional updates.'));
    }
    return updateNote(id, {
      is_pinned: currentPinStatus ? 0 : 1,
      expected_is_pinned: currentPinStatus ? 1 : 0,
      expected_revision: expectedRevision,
    });
  };

  /** @param {number | string} id @param {boolean | number} currentFavoriteStatus @param {number} expectedRevision */
  const toggleFavorite = (id, currentFavoriteStatus, expectedRevision) => {
    if (!Number.isSafeInteger(expectedRevision) || Number(expectedRevision) <= 0) {
      return Promise.reject(new Error('This note does not have a valid revision for conditional updates.'));
    }
    return updateNote(id, {
      is_favorite: currentFavoriteStatus ? 0 : 1,
      expected_is_favorite: currentFavoriteStatus ? 1 : 0,
      expected_revision: expectedRevision,
    });
  };

  /** @param {ImportNoteRequest} payload @param {number | string} [expectedUserId] */
  const importNoteFile = async (payload, expectedUserId) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = await notesService.importNote(payload, expectedUserId);
      return response?.data?.data?.note;
    } catch (error) {
      throw error;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  return {
    notes,
    setNotes,
    pagination,
    loading,
    error,
    clearError,
    fetchNotes,
    createNote,
    updateNote,
    deleteNote,
    togglePin,
    toggleFavorite,
    importNoteFile,
  };
};
