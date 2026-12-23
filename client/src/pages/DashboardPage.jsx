import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Plus, Upload, Pin, Star, FileText, FolderOpen } from 'lucide-react';
import SearchBar from '../components/notes/SearchBar';
import NoteList from '../components/notes/NoteList';
import NoteEditor from '../components/notes/NoteEditor';
import Sidebar from '../components/common/Sidebar';
import Modal from '../components/common/Modal';
import ConfirmDeleteModal from '../components/common/ConfirmDeleteModal';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import { useNotes } from '../hooks/useNotes';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../context/ToastContext';
import { getErrorMessage, getGreeting } from '../utils/helpers';
import { getWriteCapabilities } from '../services/notesService';

const PAGE_LIMIT = 9;

/** @typedef {import('../services/notesService').NoteListParams} NoteListParams */

const DashboardPage = () => {
  const {
    notes,
    pagination = { page: 1, limit: PAGE_LIMIT, total: 0, totalPages: 1 },
    loading,
    error,
    clearError,
    fetchNotes,
    createNote,
    deleteNote,
    togglePin,
    toggleFavorite,
    importNoteFile,
  } = useNotes();

  /** @type {[NoteListParams, React.Dispatch<React.SetStateAction<NoteListParams>>]} */
  const [filterParams, setFilterParams] = useState(
    /** @type {NoteListParams} */ ({ sort: 'newest', page: 1, limit: PAGE_LIMIT })
  );
  /** @type {React.MutableRefObject<NoteListParams>} */
  const latestFiltersRef = useRef(filterParams);
  latestFiltersRef.current = filterParams;
  /** @type {React.MutableRefObject<HTMLInputElement | null>} */
  const fileInputRef = useRef(null);

  const [sidebarFilter, setSidebarFilter] = useState(
    /** @type {import('../components/notes/SearchBar').SearchFilterOption} */ ('all')
  );
  const [viewMode, setViewMode] = useState(/** @type {'grid' | 'list'} */ ('grid'));
  const { showToast } = useToast();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [draftOwnerId, setDraftOwnerId] = useState(/** @type {number | null} */ (null));
  const [noteToDelete, setNoteToDelete] = useState(/** @type {number | string | null} */ (null));
  const [isDeleting, setIsDeleting] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newTags, setNewTags] = useState('');
  const [newIsPinned, setNewIsPinned] = useState(false);
  const [newIsFavorite, setNewIsFavorite] = useState(false);
  const draftVersionRef = useRef(0);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [writeCapabilities, setWriteCapabilities] = useState(/** @type {import('../services/notesService').NotesWriteCapabilities | null} */ (null));
  const [writeCapabilitiesReady, setWriteCapabilitiesReady] = useState(false);

  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  useEffect(() => {
    let active = true;
    getWriteCapabilities()
      .then((capabilities) => {
        if (!active) return;
        setWriteCapabilities(capabilities);
        setWriteCapabilitiesReady(true);
      })
      .catch(() => {
        if (!active) return;
        setWriteCapabilities(null);
        setWriteCapabilitiesReady(true);
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!writeCapabilitiesReady) return;
    if (searchParams.get('new') === '1') {
      if (!writeCapabilities?.accountBoundCreate) {
        setActionError('Secure note creation is unavailable from this API. Refresh after the compatible API is restored.');
        searchParams.delete('new');
        setSearchParams(searchParams, { replace: true });
        return;
      }
      draftVersionRef.current += 1;
      setFormError('');
      setDraftOwnerId(user?.id ?? null);
      setIsModalOpen(true);
      searchParams.delete('new');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, user?.id, writeCapabilities, writeCapabilitiesReady]);

  /** @param {import('../components/notes/SearchBar').SearchFilterPayload} params */
  const handleFilterChange = useCallback((/** @type {import('../components/notes/SearchBar').SearchFilterPayload} */ params) => {
    setFilterParams({ ...params, page: 1, limit: PAGE_LIMIT });
    if (params.favorite === 'true') {
      setSidebarFilter('favorite');
    } else if (params.pinned === 'true') {
      setSidebarFilter('pinned');
    } else {
      setSidebarFilter('all');
    }
  }, []);

  /** @param {import('../components/notes/SearchBar').SearchFilterOption} type */
  const handleSidebarFilter = (type) => {
    setSidebarFilter(type);
    setFilterParams((prev) => ({
      ...prev,
      page: 1,
      limit: PAGE_LIMIT,
      pinned: type === 'pinned' ? 'true' : undefined,
      favorite: type === 'favorite' ? 'true' : undefined,
    }));
  };

  useEffect(() => {
    setActionError('');
    fetchNotes(filterParams).catch(() => {});
  }, [filterParams, fetchNotes]);

  /** @param {React.FormEvent<HTMLFormElement>} e */
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (!writeCapabilities?.accountBoundCreate) {
      setFormError('Secure note creation is unavailable from this API. Refresh after the compatible API is restored.');
      return;
    }
    if (draftOwnerId === null) {
      setFormError('Your account could not be confirmed. Reload before saving this note.');
      return;
    }
    if (!newTitle.trim()) {
      setFormError('Title is required');
      return;
    }
    if (!newContent.trim() || newContent === '<p></p>') {
      setFormError('Note content cannot be empty');
      return;
    }

    setFormError('');
    setIsSubmitting(true);
    const submittedDraftVersion = draftVersionRef.current;
    try {
      /** @type {import('../services/notesService').CreateNoteRequest} */
      const payload = {
        title: newTitle.trim(),
        content: newContent,
        is_pinned: newIsPinned ? 1 : 0,
      };
      if (newCategory.trim()) payload.category = newCategory.trim();
      if (newTags.trim()) payload.tags = newTags.trim();
      if (newIsFavorite) payload.is_favorite = 1;

      await createNote(payload, draftOwnerId);
      if (draftVersionRef.current === submittedDraftVersion) {
        setIsModalOpen(false);
        setNewTitle('');
        setNewContent('');
        setNewCategory('');
        setNewTags('');
        setNewIsPinned(false);
        setNewIsFavorite(false);
      }
      showToast('Note created successfully');
      fetchNotes(latestFiltersRef.current).catch(() => {});
    } catch (err) {
      setFormError(getErrorMessage(err, 'Failed to save note'));
    } finally {
      setIsSubmitting(false);
    }
  };

  /** @param {React.ChangeEvent<HTMLInputElement>} e */
  const handleFileImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !importNoteFile) return;
    if (!writeCapabilities?.accountBoundImport) {
      setActionError('Secure import is unavailable from this API. Refresh after the compatible API is restored.');
      e.target.value = '';
      return;
    }
    const expectedUserId = user?.id;
    if (expectedUserId === undefined || expectedUserId === null) {
      setActionError('Your account could not be confirmed. Reload before importing this note.');
      return;
    }

    setActionError('');
    try {
      const content = await file.text();
      await importNoteFile({ filename: file.name, content }, expectedUserId);
      showToast(`Imported "${file.name}"`);
      fetchNotes(latestFiltersRef.current).catch(() => {});
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not import file'));
    } finally {
      e.target.value = '';
    }
  };

  /** @param {number | string} id */
  const handleDeleteRequest = (id) => {
    setNoteToDelete(id);
  };

  const handleConfirmDelete = async () => {
    if (!noteToDelete) return;
    setIsDeleting(true);
    setActionError('');
    try {
      await deleteNote(noteToDelete);
      setNoteToDelete(null);
      showToast('Note deleted', 'info');
      fetchNotes(latestFiltersRef.current).catch(() => {});
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not delete note'));
    } finally {
      setIsDeleting(false);
    }
  };

  const canMutateFlags = writeCapabilitiesReady && Boolean(
    writeCapabilities?.conditionalFlagUpdates &&
    writeCapabilities?.revisionGuardedUpdates
  );

  /**
   * @param {number | string} id
   * @param {boolean} currentPin
   * @param {number} revision
   */
  const handlePin = async (id, currentPin, revision) => {
    if (!canMutateFlags || !Number.isSafeInteger(revision) || Number(revision) <= 0) {
      setActionError('Conditional flag updates require a compatible API and a valid note revision.');
      return;
    }
    setActionError('');
    try {
      await togglePin(id, currentPin, revision);
      showToast(currentPin ? 'Note unpinned' : 'Note pinned to top', 'info');
      fetchNotes(latestFiltersRef.current).catch(() => {});
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update pin status'));
    }
  };

  /**
   * @param {number | string} id
   * @param {boolean} currentFav
   * @param {number} revision
   */
  const handleFavorite = async (id, currentFav, revision) => {
    if (!toggleFavorite) return;
    if (!canMutateFlags || !Number.isSafeInteger(revision) || Number(revision) <= 0) {
      setActionError('Conditional flag updates require a compatible API and a valid note revision.');
      return;
    }
    setActionError('');
    try {
      await toggleFavorite(id, currentFav, revision);
      showToast(currentFav ? 'Removed from favorites' : 'Added to favorites', 'info');
      fetchNotes(latestFiltersRef.current).catch(() => {});
    } catch (err) {
      setActionError(getErrorMessage(err, 'Could not update favorite status'));
    }
  };

  /** @param {number} nextPage */
  const handlePageChange = (nextPage) => {
    setFilterParams((prev) => ({ ...prev, page: nextPage, limit: PAGE_LIMIT }));
  };

  const hasActiveFilters = Boolean(
    filterParams.search ||
    filterParams.category ||
    filterParams.tag ||
    filterParams.pinned === 'true' ||
    filterParams.favorite === 'true'
  );
  const pinnedCount = notes.filter((n) => Boolean(n.is_pinned)).length;
  const favoriteCount = notes.filter((n) => Boolean(n.is_favorite)).length;
  const matchingNotesCount = typeof pagination?.total === 'number'
    ? pagination.total
    : notes.length;
  const categoryCount = new Set(
    notes.map((n) => (n.category || 'General').trim()).filter(Boolean)
  ).size;
  const displayName = user?.name || user?.username || '';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-6">
        <div>
          <p className="text-xs font-medium text-muted tracking-wide mb-1">
            {getGreeting()}{displayName ? `, ${displayName}` : ''} · {todayLabel}
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-primary tracking-tight">
            My Notes
          </h1>
          <p className="text-sm text-muted mt-1">
            Organize, search, and manage your rich text notes
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <input
            ref={fileInputRef}
            type="file"
            accept=".txt,.md,.html,.json"
            onChange={handleFileImport}
            disabled={!writeCapabilities?.accountBoundImport}
            className="sr-only"
            tabIndex={-1}
            aria-label="Import note file"
          />
          <Button
            type="button"
            variant="secondary"
            onClick={() => fileInputRef.current?.click()}
            disabled={!writeCapabilities?.accountBoundImport}
            title={!writeCapabilities?.accountBoundImport ? 'Secure import is unavailable from this API' : undefined}
          >
            <Upload size={16} strokeWidth={1.75} className="text-muted" />
            <span>Import File</span>
          </Button>

          <Button
            disabled={!writeCapabilities?.accountBoundCreate}
            title={!writeCapabilities?.accountBoundCreate ? 'Secure note creation is unavailable from this API' : undefined}
            onClick={() => {
              if (!writeCapabilities?.accountBoundCreate) {
                setActionError('Secure note creation is unavailable from this API. Refresh after the compatible API is restored.');
                return;
              }
              draftVersionRef.current += 1;
              setFormError('');
              setDraftOwnerId(user?.id ?? null);
              setIsModalOpen(true);
            }}
          >
            <Plus size={16} strokeWidth={1.75} />
            <span>New Note</span>
          </Button>
        </div>
      </div>

      {error && (
        <div role="alert" className="mb-4 flex items-center justify-between gap-3 p-4 bg-danger-soft border border-danger/20 text-danger rounded-xl text-sm">
          <span>{error}</span>
          <button
            type="button"
            onClick={clearError}
            aria-label="Dismiss fetch error"
            className="text-xs font-medium underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {actionError && (
        <div role="alert" className="mb-6 flex items-center justify-between gap-3 p-4 bg-danger-soft border border-danger/20 text-danger rounded-xl text-sm">
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError('')}
            aria-label="Dismiss error"
            className="text-xs font-medium underline hover:no-underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {writeCapabilitiesReady && (!writeCapabilities ||
        !writeCapabilities.accountBoundCreate ||
        !writeCapabilities.accountBoundImport ||
        !writeCapabilities.revisionGuardedUpdates ||
        !writeCapabilities.conditionalFlagUpdates) && (
        <div role="status" className="mb-4 p-3 bg-danger-soft border border-danger/20 text-danger rounded-lg text-sm">
          This API does not report all secure note-write capabilities. Revision-aware saves, account-bound create/import, and conditional pin/favorite actions require a compatible API.
        </div>
      )}

      {/* Workspace Stats Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <button
          type="button"
          onClick={() => handleSidebarFilter('all')}
          className={`text-left p-4 rounded-xl border bg-surface shadow-card hover:border-accent transition-all duration-150 flex items-center justify-between ${
            sidebarFilter === 'all' ? 'border-accent/60 ring-1 ring-accent/20' : 'border-subtle'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted">
              {hasActiveFilters ? 'Matching Notes' : 'Total Notes'}
            </p>
            <p className="font-display text-2xl font-bold text-primary mt-0.5">{matchingNotesCount}</p>
          </div>
          <span className="p-2.5 rounded-lg bg-accent-soft text-accent" aria-hidden="true">
            <FileText size={18} strokeWidth={1.75} />
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSidebarFilter('pinned')}
          className={`text-left p-4 rounded-xl border bg-surface shadow-card hover:border-accent transition-all duration-150 flex items-center justify-between ${
            sidebarFilter === 'pinned' ? 'border-accent/60 ring-1 ring-accent/20' : 'border-subtle'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted">Pinned (Page)</p>
            <p className="font-display text-2xl font-bold text-primary mt-0.5">{pinnedCount}</p>
          </div>
          <span className="p-2.5 rounded-lg bg-accent-soft text-accent" aria-hidden="true">
            <Pin size={18} strokeWidth={1.75} />
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSidebarFilter('favorite')}
          className={`text-left p-4 rounded-xl border bg-surface shadow-card hover:border-accent transition-all duration-150 flex items-center justify-between ${
            sidebarFilter === 'favorite' ? 'border-accent/60 ring-1 ring-accent/20' : 'border-subtle'
          }`}
        >
          <div>
            <p className="text-xs font-medium text-muted">Favorites (Page)</p>
            <p className="font-display text-2xl font-bold text-primary mt-0.5">{favoriteCount}</p>
          </div>
          <span className="p-2.5 rounded-lg bg-accent-soft text-accent" aria-hidden="true">
            <Star size={18} strokeWidth={1.75} />
          </span>
        </button>

        <div className="p-4 rounded-xl border border-subtle bg-surface shadow-card flex items-center justify-between">
          <div>
            <p className="text-xs font-medium text-muted">Categories</p>
            <p className="font-display text-2xl font-bold text-primary mt-0.5">{categoryCount}</p>
          </div>
          <span className="p-2.5 rounded-lg bg-accent-soft text-accent" aria-hidden="true">
            <FolderOpen size={18} strokeWidth={1.75} />
          </span>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-6">
        {/* Responsive Sidebar */}
        <Sidebar
          activeFilter={sidebarFilter}
          onSelectFilter={handleSidebarFilter}
          totalCount={matchingNotesCount}
          pinnedCount={pinnedCount}
          favoriteCount={favoriteCount}
        />

        {/* Main Content Area */}
        <div className="flex-1 min-w-0">
          {/* Filters and Search */}
          <div className="mb-6">
            <SearchBar
              onFilterChange={handleFilterChange}
              activeFilter={sidebarFilter}
              onFilterSelect={handleSidebarFilter}
              viewMode={viewMode}
              onViewModeChange={setViewMode}
            />
          </div>

          {/* Notes Grid */}
          <NoteList
            notes={notes}
            loading={loading}
            viewMode={viewMode}
            onDelete={handleDeleteRequest}
            onPin={handlePin}
            onFavorite={handleFavorite}
            canMutateFlags={canMutateFlags}
            onNoteClick={(id) => navigate(`/notes/${id}`)}
            onCreateNote={() => {
              if (!writeCapabilities?.accountBoundCreate) {
                setActionError('Secure note creation is unavailable from this API. Refresh after the compatible API is restored.');
                return;
              }
              draftVersionRef.current += 1;
              setFormError('');
              setDraftOwnerId(user?.id ?? null);
              setIsModalOpen(true);
            }}
          />

          {/* Pagination Controls */}
          {pagination && pagination.totalPages > 1 && (
            <div className="mt-6 flex items-center justify-between bg-surface px-4 py-3 rounded-xl border border-subtle shadow-card">
              <span className="text-xs text-muted">
                Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page <= 1}
                  onClick={() => handlePageChange(pagination.page - 1)}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => handlePageChange(pagination.page + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create Note Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title="Create New Note"
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div className="p-3 bg-danger-soft border border-danger/20 text-danger rounded-lg text-sm">
              {formError}
            </div>
          )}

          <Input
            label="Title"
            placeholder="e.g. Project Ideas, Meeting Notes"
            value={newTitle}
            onChange={(e) => { draftVersionRef.current += 1; setNewTitle(e.target.value); }}
            required
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Category"
              placeholder="e.g. Work, Personal, Study"
              value={newCategory}
              onChange={(e) => { draftVersionRef.current += 1; setNewCategory(e.target.value); }}
            />
            <Input
              label="Tags (comma-separated)"
              placeholder="e.g. urgent, roadmap"
              value={newTags}
              onChange={(e) => { draftVersionRef.current += 1; setNewTags(e.target.value); }}
            />
          </div>

          <div>
            <span className="block text-sm font-medium text-primary mb-1.5">
              Content
            </span>
            <NoteEditor
              content={newContent}
              onChange={(html) => { draftVersionRef.current += 1; setNewContent(html); }}
              placeholder="Write your note with rich text formatting..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="pin-checkbox"
                checked={newIsPinned}
                onChange={(e) => { draftVersionRef.current += 1; setNewIsPinned(e.target.checked); }}
                className="h-4 w-4 accent-accent rounded border-subtle focus:ring-accent"
              />
              <label htmlFor="pin-checkbox" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary cursor-pointer">
                <Pin size={14} strokeWidth={1.75} className="text-muted" />
                <span>Pin this note to top</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="favorite-checkbox"
                checked={newIsFavorite}
                onChange={(e) => { draftVersionRef.current += 1; setNewIsFavorite(e.target.checked); }}
                className="h-4 w-4 accent-accent rounded border-subtle focus:ring-accent"
              />
              <label htmlFor="favorite-checkbox" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary cursor-pointer">
                <Star size={14} strokeWidth={1.75} className="text-muted" />
                <span>Mark as favorite</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-subtle">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Saving...' : 'Save Note'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteModal
        isOpen={Boolean(noteToDelete)}
        onClose={() => setNoteToDelete(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
    </div>
  );
};

export default DashboardPage;
