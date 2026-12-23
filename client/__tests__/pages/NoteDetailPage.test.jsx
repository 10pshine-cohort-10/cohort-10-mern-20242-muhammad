import React from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, Link } from 'react-router-dom';
import NoteDetailPage from '../../src/pages/NoteDetailPage';
import * as notesService from '../../src/services/notesService';

/** @typedef {import('../../src/services/notesService').NoteItem} NoteItem */
/** @typedef {import('../../src/services/notesService').UpdateNoteRequest} UpdateNoteRequest */
/** @typedef {{ data: { data: { note: NoteItem } } }} NoteServiceResponse */

jest.mock('../../src/services/notesService');
jest.mock(
  '../../src/components/notes/NoteEditor',
  () =>
    /** @param {{ content?: string, onChange: (value: string) => void }} props */
    ({ content, onChange }) => (
      <textarea
        data-testid="mock-detail-editor"
        value={content}
        onChange={(e) => onChange(e.target.value)}
      />
    )
);

const mockNavigate = jest.fn();
jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockNavigate
}));

describe('NoteDetailPage Component (Note Editing & Deletion)', () => {
  /** @type {NoteItem} */
  const existingNote = {
    id: 42,
    revision: 1,
    title: 'Initial Title',
    content: '<p>Initial body content</p>',
    is_pinned: 0,
    created_at: '2026-11-14T10:00:00Z',
    updated_at: '2026-11-14T10:30:00Z'
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderNoteDetail = () =>
    render(
      <MemoryRouter initialEntries={['/notes/42']}>
        <Routes>
          <Route path="/notes/:id" element={<NoteDetailPage />} />
        </Routes>
      </MemoryRouter>
    );

  it('loads and displays existing note for editing', async () => {
    try {
      notesService.getNoteById.mockResolvedValueOnce({
        data: { data: { note: existingNote } }
      });

      renderNoteDetail();

      await waitFor(() => {
        expect(notesService.getNoteById).toHaveBeenCalledWith('42');
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
        expect(screen.getByTestId('mock-detail-editor')).toHaveValue('<p>Initial body content</p>');
      });
    } catch (error) {
      throw error;
    }
  });

  it('updates note title and content and shows success message on save', async () => {
    try {
      notesService.getNoteById.mockResolvedValueOnce({
        data: { data: { note: existingNote } }
      });
      notesService.updateNote.mockResolvedValueOnce({
        data: {
          data: {
            note: {
              ...existingNote,
              title: 'Updated Note Title',
              content: '<p>Updated content</p>',
              is_pinned: 1,
              revision: 2,
              updated_at: '2026-11-14T12:00:00Z'
            }
          }
        }
      });

      renderNoteDetail();

      await waitFor(() => {
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByDisplayValue('Initial Title'), {
        target: { value: 'Updated Note Title' }
      });
      fireEvent.change(screen.getByTestId('mock-detail-editor'), {
        target: { value: '<p>Updated content</p>' }
      });
      fireEvent.click(screen.getByLabelText(/Pinned to top/i));

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(notesService.updateNote).toHaveBeenCalledWith('42', {
          title: 'Updated Note Title',
          content: '<p>Updated content</p>',
          category: '',
          tags: '',
          is_pinned: 1,
          is_favorite: 0,
          expected_revision: 1
        });
        expect(screen.getByText('Note saved successfully!')).toBeInTheDocument();
      });

      notesService.updateNote.mockResolvedValueOnce({
        data: { data: { note: { ...existingNote, revision: 3 } } }
      });
      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
      await waitFor(() => {
        expect(notesService.updateNote).toHaveBeenLastCalledWith('42', expect.objectContaining({
          expected_revision: 2
        }));
      });
    } catch (error) {
      throw error;
    }
  });

  it('displays error message when saving edited note fails', async () => {
    try {
      notesService.getNoteById.mockResolvedValueOnce({
        data: { data: { note: existingNote } }
      });
      notesService.updateNote.mockRejectedValueOnce({
        response: { data: { message: 'Failed to update note on server' } }
      });

      renderNoteDetail();

      await waitFor(() => {
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(screen.getByText('Failed to update note on server')).toBeInTheDocument();
      });
    } catch (error) {
      throw error;
    }
  });

  it('refuses to save when the API response has no note revision', async () => {
    try {
      const { revision, ...legacyNote } = existingNote;
      notesService.getNoteById.mockResolvedValueOnce({
        data: { data: { note: legacyNote } }
      });
      renderNoteDetail();

      await waitFor(() => expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument());
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDisabled();
      expect(screen.getByText(/did not provide a note revision/i)).toBeInTheDocument();
      expect(notesService.updateNote).not.toHaveBeenCalled();
    } catch (error) {
      throw error;
    }
  });

  it('opens confirmation dialog and deletes note when Confirm Delete is clicked', async () => {
    try {
      notesService.getNoteById.mockResolvedValueOnce({
        data: { data: { note: existingNote } }
      });
      notesService.deleteNote.mockResolvedValueOnce({
        data: { success: true }
      });

      renderNoteDetail();

      await waitFor(() => {
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));

      expect(
        screen.getByText(/Are you sure you want to permanently delete this note\?/i)
      ).toBeInTheDocument();

      fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));

      await waitFor(() => {
        expect(notesService.deleteNote).toHaveBeenCalledWith('42');
        expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
      });
    } catch (error) {
      throw error;
    }
  });

  it('refuses to save when the API response has no note revision', async () => {
    try {
      const { revision, ...legacyNote } = existingNote;
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string]>} */
      const getNoteByIdMock = /** @type {unknown} */ (notesService.getNoteById);
      getNoteByIdMock.mockResolvedValueOnce({
        data: { data: { note: legacyNote } }
      });
      renderNoteDetail();

      await waitFor(() => expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument());
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDisabled();
      expect(screen.getByText(/did not provide a note revision/i)).toBeInTheDocument();
      expect(notesService.updateNote).not.toHaveBeenCalled();
    } catch (error) {
      throw error;
    }
  });

  it('does not navigate away from another editor after the deleting editor unmounts', async () => {
    try {
      /** @type {((value: { data: { success: boolean } }) => void) | undefined} */
      let resolveDelete;
      /** @type {jest.Mock<Promise<{ data: { data: { note: NoteItem } } }>, [number | string]>} */
      const getNoteByIdMock = /** @type {unknown} */ (notesService.getNoteById);
      getNoteByIdMock.mockImplementation((noteId) => Promise.resolve({
        data: { data: { note: { ...existingNote, id: Number(noteId), title: `Note ${noteId}` } } }
      }));
      notesService.deleteNote.mockImplementation(() => new Promise((resolve) => { resolveDelete = resolve; }));

      render(
        <MemoryRouter initialEntries={['/notes/42']}>
          <Link to="/dashboard">Leave editor</Link>
          <Link to="/notes/43">Open another note</Link>
          <Routes>
            <Route path="/notes/:id" element={<NoteDetailPage />} />
            <Route path="/dashboard" element={<div>Dashboard</div>} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => expect(screen.getByDisplayValue('Note 42')).toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /^Delete$/i }));
      fireEvent.click(screen.getByRole('button', { name: /Confirm Delete/i }));
      fireEvent.click(screen.getByText('Leave editor'));
      expect(screen.getByText('Dashboard')).toBeInTheDocument();
      fireEvent.click(screen.getByText('Open another note'));
      await waitFor(() => expect(screen.getByDisplayValue('Note 43')).toBeInTheDocument());

      await act(async () => {
        resolveDelete?.({ data: { success: true } });
        await Promise.resolve();
      });
      expect(mockNavigate).not.toHaveBeenCalled();
      expect(screen.getByDisplayValue('Note 43')).toBeInTheDocument();
    } catch (error) {
      throw error;
    }
  });

  it('fetches the newer note on version conflict while preserving the local draft for reconciliation', async () => {
    try {
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string]>} */
      const getNoteByIdMock = /** @type {unknown} */ (notesService.getNoteById);
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string, UpdateNoteRequest]>} */
      const updateNoteMock = /** @type {unknown} */ (notesService.updateNote);

      getNoteByIdMock
        .mockResolvedValueOnce({
          data: { data: { note: existingNote } }
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              note: {
                ...existingNote,
                content: '<p>Server latest content with <a href="https://example.com/updated">link</a></p>',
                is_pinned: 1,
                revision: 2,
                updated_at: '2026-11-14T11:00:00Z'
              }
            }
          }
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              note: {
                ...existingNote,
                content: '<p>Server latest content with <a href="https://example.com/updated">link</a></p>',
                is_pinned: 1,
                revision: 2,
                updated_at: '2026-11-14T11:00:00Z'
              }
            }
          }
        });

      updateNoteMock
        .mockRejectedValueOnce({
          response: {
            status: 409,
            data: {
              message: 'This note changed since it was opened. Reload it before saving.',
              code: 'NOTE_VERSION_CONFLICT'
            }
          }
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              note: {
                ...existingNote,
                content: '<p>Unsaved local draft</p>',
                is_pinned: 1,
                revision: 3,
                updated_at: '2026-11-14T11:05:00Z'
              }
            }
          }
        });

      renderNoteDetail();

      await waitFor(() => {
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByTestId('mock-detail-editor'), {
        target: { value: '<p>Unsaved local draft</p>' }
      });

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(screen.getByText(/This note changed since it was opened/i)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Fetch Latest Note/i })).toBeInTheDocument();
        expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDisabled();
      });
      expect(screen.getByTestId('mock-detail-editor')).toHaveValue('<p>Unsaved local draft</p>');

      fireEvent.click(screen.getByRole('button', { name: /Fetch Latest Note/i }));

      await waitFor(() => {
        expect(screen.getByTestId('conflict-reconciliation-panel')).toBeInTheDocument();
        expect(screen.getByText(/Latest Server Version \(Revision 2\)/i)).toBeInTheDocument();
        expect(screen.getByText(/Server latest content with link \(https:\/\/example\.com\/updated\)/i)).toBeInTheDocument();
      });
      expect(screen.getByTestId('mock-detail-editor')).toHaveValue('<p>Unsaved local draft</p>');
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /Dismiss/i }));
      expect(screen.queryByTestId('conflict-reconciliation-panel')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Fetch Latest Note/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeDisabled();

      fireEvent.click(screen.getByRole('button', { name: /Fetch Latest Note/i }));
      await waitFor(() => {
        expect(screen.getByTestId('conflict-reconciliation-panel')).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Keep Draft & Use Revision 2/i }));
      expect(screen.queryByTestId('conflict-reconciliation-panel')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Save Changes/i })).toBeEnabled();

      fireEvent.click(screen.getByLabelText(/Pinned to top/i));
      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(updateNoteMock).toHaveBeenLastCalledWith('42', expect.objectContaining({
          content: '<p>Unsaved local draft</p>',
          is_pinned: 1,
          expected_revision: 2
        }));
        expect(screen.getByText('Note saved successfully!')).toBeInTheDocument();
      });
    } catch (error) {
      throw error;
    }
  });

  it('allows discarding the local draft to use the fetched server version after a conflict', async () => {
    try {
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string]>} */
      const getNoteByIdMock = /** @type {unknown} */ (notesService.getNoteById);
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string, UpdateNoteRequest]>} */
      const updateNoteMock = /** @type {unknown} */ (notesService.updateNote);

      getNoteByIdMock
        .mockResolvedValueOnce({
          data: { data: { note: existingNote } }
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              note: {
                ...existingNote,
                title: 'Server Updated Title',
                content: '<p>Server updated content</p>',
                is_pinned: 1,
                revision: 2
              }
            }
          }
        });

      updateNoteMock
        .mockRejectedValueOnce({
          response: {
            status: 409,
            data: {
              message: 'This note changed since it was opened. Reload it before saving.',
              code: 'NOTE_VERSION_CONFLICT'
            }
          }
        })
        .mockResolvedValueOnce({
          data: {
            data: {
              note: {
                ...existingNote,
                title: 'Server Updated Title',
                content: '<p>Server updated content</p>',
                is_pinned: 1,
                revision: 3
              }
            }
          }
        });

      renderNoteDetail();

      await waitFor(() => {
        expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument();
      });

      fireEvent.change(screen.getByTestId('mock-detail-editor'), {
        target: { value: '<p>Local draft to discard</p>' }
      });
      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Fetch Latest Note/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Fetch Latest Note/i }));

      await waitFor(() => {
        expect(screen.getByRole('button', { name: /Use Server Version/i })).toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Use Server Version/i }));

      await waitFor(() => {
        expect(screen.getByDisplayValue('Server Updated Title')).toBeInTheDocument();
        expect(screen.getByTestId('mock-detail-editor')).toHaveValue('<p>Server updated content</p>');
        expect(screen.queryByTestId('conflict-reconciliation-panel')).not.toBeInTheDocument();
      });

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
      await waitFor(() => {
        expect(updateNoteMock).toHaveBeenLastCalledWith('42', expect.objectContaining({
          title: 'Server Updated Title',
          expected_revision: 2
        }));
      });
    } catch (error) {
      throw error;
    }
  });
  it('ignores stale Fetch Latest Note responses from an earlier editor visit', async () => {
    try {
      /** @type {((value: NoteServiceResponse) => void) | undefined} */
      let resolveStaleFetch;
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string]>} */
      const getNoteByIdMock = /** @type {unknown} */ (notesService.getNoteById);
      /** @type {jest.Mock<Promise<NoteServiceResponse>, [number | string, UpdateNoteRequest]>} */
      const updateNoteMock = /** @type {unknown} */ (notesService.updateNote);

      getNoteByIdMock
        .mockResolvedValueOnce({
          data: { data: { note: existingNote } }
        })
        .mockImplementationOnce(() => new Promise((resolve) => { resolveStaleFetch = resolve; }))
        .mockResolvedValueOnce({
          data: { data: { note: { ...existingNote, id: 43, title: 'Note 43', revision: 5 } } }
        })
        .mockResolvedValueOnce({
          data: { data: { note: { ...existingNote, id: 42, title: 'Reopened Note 42', revision: 3 } } }
        });

      updateNoteMock
        .mockRejectedValueOnce({
          response: {
            status: 409,
            data: {
              message: 'This note changed since it was opened. Reload it before saving.',
              code: 'NOTE_VERSION_CONFLICT'
            }
          }
        })
        .mockResolvedValueOnce({
          data: { data: { note: { ...existingNote, id: 42, title: 'Reopened Note 42', revision: 4 } } }
        });

      render(
        <MemoryRouter initialEntries={['/notes/42']}>
          <Link to="/notes/43">Open 43</Link>
          <Link to="/notes/42">Reopen 42</Link>
          <Routes>
            <Route path="/notes/:id" element={<NoteDetailPage />} />
          </Routes>
        </MemoryRouter>
      );

      await waitFor(() => expect(screen.getByDisplayValue('Initial Title')).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
      await waitFor(() => expect(screen.getByRole('button', { name: /Fetch Latest Note/i })).toBeInTheDocument());

      fireEvent.click(screen.getByRole('button', { name: /Fetch Latest Note/i }));
      fireEvent.click(screen.getByText('Open 43'));
      await waitFor(() => expect(screen.getByDisplayValue('Note 43')).toBeInTheDocument());

      fireEvent.click(screen.getByText('Reopen 42'));
      await waitFor(() => expect(screen.getByDisplayValue('Reopened Note 42')).toBeInTheDocument());

      await act(async () => {
        resolveStaleFetch?.({
          data: {
            data: {
              note: {
                ...existingNote,
                title: 'Stale Visit Title',
                revision: 99
              }
            }
          }
        });
        await Promise.resolve();
      });

      expect(screen.queryByTestId('conflict-reconciliation-panel')).not.toBeInTheDocument();
      expect(screen.getByDisplayValue('Reopened Note 42')).toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: /Save Changes/i }));
      await waitFor(() => {
        expect(updateNoteMock).toHaveBeenLastCalledWith('42', expect.objectContaining({
          title: 'Reopened Note 42',
          expected_revision: 3
        }));
      });
    } catch (error) {
      throw error;
    }
  });
});
