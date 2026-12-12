import { useState, useCallback, useRef } from 'react';
import * as notesService from '../services/notesService';

export const useNotes = () => {
  const [notes, setNotes] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const latestFetchIdRef = useRef(0);

  const fetchNotes = useCallback(async (params = {}) => {
    const requestId = ++latestFetchIdRef.current;
    setLoading(true);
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
        setLoading(false);
      }
    }
  }, []);

  const clearError = useCallback(() => setError(null), []);

  const createNote = async (data) => {
    setLoading(true);
    try {
      const response = await notesService.createNote(data);
      return response?.data?.data?.note;
    } finally {
      setLoading(false);
    }
  };

  const updateNote = async (id, data) => {
    setLoading(true);
    try {
      const response = await notesService.updateNote(id, data);
      return response?.data?.data?.note;
    } finally {
      setLoading(false);
    }
  };

  const deleteNote = async (id) => {
    setLoading(true);
    try {
      await notesService.deleteNote(id);
    } finally {
      setLoading(false);
    }
  };

  const togglePin = async (id, currentPinStatus) => {
    return updateNote(id, { is_pinned: currentPinStatus ? 0 : 1 });
  };

  const toggleFavorite = async (id, currentFavoriteStatus) => {
    return updateNote(id, { is_favorite: currentFavoriteStatus ? 0 : 1 });
  };

  const importNoteFile = async (payload) => {
    setLoading(true);
    try {
      const response = await notesService.importNote(payload);
      return response?.data?.data?.note;
    } finally {
      setLoading(false);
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
