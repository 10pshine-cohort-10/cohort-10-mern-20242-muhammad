import { useState, useCallback, useRef } from 'react';
import * as notesService from '../services/notesService';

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
 *   togglePin: (id: number | string, currentPinStatus: boolean | number) => Promise<NoteItem | undefined>,
 *   toggleFavorite: (id: number | string, currentFavoriteStatus: boolean | number) => Promise<NoteItem | undefined>,
 *   importNoteFile: (payload: ImportNoteRequest) => Promise<NoteItem | undefined>,
 * }}
 */
export const useNotes = () => {
  const [notes, setNotes] = useState(/** @type {NoteItem[]} */ ([]));
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [fetchLoading, setFetchLoading] = useState(false);
  const [pendingMutations, setPendingMutations] = useState(0);
  const [error, setError] = useState(null);
  const latestFetchIdRef = useRef(0);
  const loading = fetchLoading || pendingMutations > 0;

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
        const msg = err.response?.data?.message || err.message || 'Failed to fetch notes';
        setError(msg);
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

  const createNote = async (data, expectedUserId) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = expectedUserId === undefined
        ? await notesService.createNote(data)
        : await notesService.createNote(data, expectedUserId);
      return response?.data?.data?.note;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  const updateNote = async (id, data) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = await notesService.updateNote(id, data);
      return response?.data?.data?.note;
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  const deleteNote = async (id) => {
    setPendingMutations((c) => c + 1);
    try {
      await notesService.deleteNote(id);
    } finally {
      setPendingMutations((c) => Math.max(0, c - 1));
    }
  };

  const togglePin = async (id, currentPinStatus) => {
    return updateNote(id, { is_pinned: currentPinStatus ? 0 : 1 });
  };

  const toggleFavorite = async (id, currentFavoriteStatus) => {
    return updateNote(id, { is_favorite: currentFavoriteStatus ? 0 : 1 });
  };

  const importNoteFile = async (payload) => {
    setPendingMutations((c) => c + 1);
    try {
      const response = await notesService.importNote(payload);
      return response?.data?.data?.note;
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
