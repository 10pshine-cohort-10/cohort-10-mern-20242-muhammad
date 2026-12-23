import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Pin, Star, Download, Trash2, Save, RefreshCw, Maximize2, Minimize2 } from 'lucide-react';
import NoteEditor from '../components/notes/NoteEditor';
import ConfirmDeleteModal from '../components/common/ConfirmDeleteModal';
import Button from '../components/common/Button';
import Input from '../components/common/Input';
import Spinner from '../components/common/Spinner';
import DOMPurify from 'dompurify';
import * as notesService from '../services/notesService';
import { useToast } from '../context/ToastContext';
import { formatDate, formatRelativeTime, getErrorMessage, getTextStats } from '../utils/helpers';

/**
 * @typedef {import('../services/notesService').NoteItem} NoteItem
 * @typedef {import('../services/notesService').UpdateNoteRequest} UpdateNoteRequest
 * @typedef {import('../services/notesService').ExportFormat} ExportFormat
 */

/**
 * @param {unknown} err
 * @returns {boolean}
 */
const isVersionConflictError = (err) => {
  if (!err || typeof err !== 'object' || !('response' in err)) return false;
  const response = /** @type {{ status?: number, data?: { code?: string } }} */ (err.response);
  return response?.status === 409 || response?.data?.code === 'NOTE_VERSION_CONFLICT';
};

/**
 * Convert HTML to plain text via DOM traversal while preserving rich-text formatting
 * markers (headings, emphasis, strikethrough, code, lists, blockquotes) and link destinations.
 * @param {string | null | undefined} html
 * @returns {string}
 */
const formatServerContentWithLinks = (html) => {
  if (!html) return '';
  const fragment = DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ['p', 'br', 'a', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'blockquote', 'pre', 'div', 'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del', 'code'],
    ALLOWED_ATTR: ['href', 'target'],
    RETURN_DOM_FRAGMENT: true,
  });
  const blockTags = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'BLOCKQUOTE', 'PRE', 'UL', 'OL']);
  /** @type {Record<string, string>} */
  const headingPrefixes = { H1: '# ', H2: '## ', H3: '### ', H4: '#### ' };
  /** @type {Record<string, string>} */
  const inlineMarkers = { STRONG: '**', B: '**', EM: '*', I: '*', U: '__', S: '~~', STRIKE: '~~', DEL: '~~' };
  /** @type {string[]} */
  const chunks = [];
  const pushNewline = (/** @type {number} */ quoteDepth) => {
    chunks.push('\n');
    if (quoteDepth > 0) chunks.push(`${'> '.repeat(quoteDepth)}`);
  };

  /**
   * @param {Node} node
   * @param {{ listType?: 'OL' | 'UL' | null, listIndex?: number, inPre?: boolean, quoteDepth?: number }} [ctx]
   */
  const walk = (node, ctx = {}) => {
    const quoteDepth = ctx.quoteDepth || 0;
    if (node.nodeType === 3) {
      const text = node.textContent || '';
      if (quoteDepth > 0 && text.includes('\n')) {
        chunks.push(text.replace(/\n/g, `\n${'> '.repeat(quoteDepth)}`));
      } else {
        chunks.push(text);
      }
      return;
    }
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    const el = /** @type {Element} */ (node);
    const tag = el.tagName ? el.tagName.toUpperCase() : '';
    if (tag === 'BR') {
      pushNewline(quoteDepth);
      return;
    }
    if (tag in headingPrefixes) {
      chunks.push(headingPrefixes[tag]);
    } else if (tag === 'BLOCKQUOTE') {
      if (chunks.length > 0 && !chunks[chunks.length - 1].endsWith('\n')) {
        chunks.push('\n');
      }
      chunks.push(`${'> '.repeat(quoteDepth + 1)}`);
    } else if (tag === 'PRE') {
      chunks.push('```\n');
    } else if (tag === 'CODE' && !ctx.inPre) {
      chunks.push('`');
    } else if (tag in inlineMarkers) {
      chunks.push(inlineMarkers[tag]);
    } else if (tag === 'LI') {
      chunks.push(ctx.listType === 'OL' ? `${ctx.listIndex ?? 1}. ` : '- ');
    }

    const nextQuoteDepth = tag === 'BLOCKQUOTE' ? quoteDepth + 1 : quoteDepth;
    if (tag === 'OL' || tag === 'UL') {
      if (chunks.length > 0 && !chunks[chunks.length - 1].endsWith('\n') && !chunks[chunks.length - 1].endsWith('> ')) {
        pushNewline(nextQuoteDepth);
      }
      let itemIndex = 0;
      Array.from(node.childNodes).forEach((child) => {
        const isLi = child.nodeType === 1 && /** @type {Element} */ (child).tagName?.toUpperCase() === 'LI';
        if (isLi) itemIndex += 1;
        walk(child, { listType: tag, listIndex: itemIndex, inPre: ctx.inPre, quoteDepth: nextQuoteDepth });
      });
    } else {
      const nextInPre = ctx.inPre || tag === 'PRE';
      Array.from(node.childNodes).forEach((child) =>
        walk(child, { ...ctx, inPre: nextInPre, quoteDepth: nextQuoteDepth })
      );
    }

    if (tag === 'A') {
      const href = el.getAttribute('href');
      const target = el.getAttribute('target');
      if (href) chunks.push(` (${href}${target ? `, target=${target}` : ''})`);
    } else if (tag === 'PRE') {
      chunks.push('\n```\n');
    } else if (tag === 'CODE' && !ctx.inPre) {
      chunks.push('`');
    } else if (tag in inlineMarkers) {
      chunks.push(inlineMarkers[tag]);
    } else if (tag === 'LI' || blockTags.has(tag)) {
      pushNewline(quoteDepth);
    }
  };

  walk(fragment);
  return chunks.join('').replace(/\n{3,}/g, '\n\n').trim();
};

const NoteDetailPage = () => {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState('');
  const [tags, setTags] = useState('');
  const [isPinned, setIsPinned] = useState(false);
  const [isFavorite, setIsFavorite] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(/** @type {string | Date | null} */ (null));
  const [revision, setRevision] = useState(/** @type {number | null} */ (null));

  const [loading, setLoading] = useState(true);
  const [loadedNoteId, setLoadedNoteId] = useState(/** @type {string | null} */ (null));
  const [loadError, setLoadError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [focusMode, setFocusMode] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState('');
  const [versionConflict, setVersionConflict] = useState(false);
  const [fetchingLatest, setFetchingLatest] = useState(false);
  const [conflictNote, setConflictNote] = useState(/** @type {NoteItem | null} */ (null));
  const hasRevision = Number.isSafeInteger(revision) && Number(revision) > 0;
  const hasUnresolvedConflict = versionConflict || conflictNote !== null;

  const currentSnapshot = JSON.stringify({
    title,
    content,
    category,
    tags,
    isPinned,
    isFavorite,
  });
  const isDirty = loadedNoteId === String(id) && savedSnapshot !== '' && currentSnapshot !== savedSnapshot;
  const textStats = useMemo(() => getTextStats(content), [content]);

  /** @type {React.MutableRefObject<string>} */
  const activeRouteIdRef = useRef(String(id));
  activeRouteIdRef.current = String(id);
  /** @type {React.MutableRefObject<string>} */
  const latestCategoryRef = useRef(category);
  latestCategoryRef.current = category;
  /** @type {React.MutableRefObject<number>} */
  const latestSaveIdRef = useRef(0);
  /** @type {React.MutableRefObject<(() => void) | null>} */
  const triggerSaveRef = useRef(null);
  /** @type {React.MutableRefObject<number>} */
  const editorVisitRef = useRef(0);
  /** @type {React.MutableRefObject<number>} */
  const latestFetchGenRef = useRef(0);
  /** @type {React.MutableRefObject<string>} */
  const activeLocationKeyRef = useRef(location.key);
  activeLocationKeyRef.current = location.key;
  /** @type {React.MutableRefObject<boolean>} */
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    setDeleting(false);
    setConfirmDeleteOpen(false);
  }, [location.key]);

  /**
   * @param {NoteItem} note
   */
  const applyNoteToEditor = (note) => {
    const nextCategory = note.category || '';
    const nextTags = note.tags || '';
    const nextPinned = Boolean(note.is_pinned);
    const nextFavorite = Boolean(note.is_favorite);
    setTitle(note.title);
    setContent(note.content);
    setCategory(nextCategory);
    setTags(nextTags);
    setIsPinned(nextPinned);
    setIsFavorite(nextFavorite);
    setUpdatedAt(note.updated_at || note.created_at);
    setRevision(note.revision);
    setSavedSnapshot(
      JSON.stringify({
        title: note.title,
        content: note.content,
        category: nextCategory,
        tags: nextTags,
        isPinned: nextPinned,
        isFavorite: nextFavorite,
      })
    );
  };

  useEffect(() => {
    let ignore = false;
    editorVisitRef.current += 1;
    latestFetchGenRef.current += 1;
    latestSaveIdRef.current += 1;
    setSaving(false);
    setLoadedNoteId(null);
    setLoadError('');
    setError('');
    setSuccessMsg('');
    setVersionConflict(false);
    setFetchingLatest(false);
    setConflictNote(null);
    setRevision(null);

    const loadNote = async () => {
      try {
        setLoading(true);
        const response = await notesService.getNoteById(/** @type {string} */ (id));
        if (ignore) return;
        /** @type {NoteItem | undefined} */
        const note = response?.data?.data?.note;
        if (note) {
          applyNoteToEditor(note);
          setLoadedNoteId(String(id));
        } else {
          setLoadError('Note not found');
        }
      } catch (err) {
        if (ignore) return;
        setLoadError(getErrorMessage(err, 'Failed to load note'));
      } finally {
        if (!ignore) setLoading(false);
      }
    };

    loadNote();
    return () => {
      ignore = true;
      editorVisitRef.current += 1;
      latestFetchGenRef.current += 1;
    };
  }, [id]);

  /**
   * @param {React.SyntheticEvent<HTMLFormElement | HTMLButtonElement>} e
   * @returns {Promise<void>}
   */
  const handleSave = async (e) => {
    e.preventDefault();
    if (saving || fetchingLatest) return;
    if (loadedNoteId !== String(id) || !hasRevision) {
      setError('This API cannot safely save note revisions. Reconnect to a compatible API before saving.');
      return;
    }
    if (hasUnresolvedConflict) {
      setError('Resolve the version conflict by selecting "Keep Draft & Use Revision" or "Use Server Version" before saving.');
      return;
    }
    if (!title.trim()) {
      setError('Title cannot be empty');
      return;
    }

    const savedRouteId = String(id);
    const saveId = ++latestSaveIdRef.current;
    latestFetchGenRef.current += 1;
    const isCurrentSave = () =>
      activeRouteIdRef.current === savedRouteId && latestSaveIdRef.current === saveId;
    const submittedTitle = title;
    const submittedContent = content;
    const submittedCategory = category;
    const submittedTags = tags;
    const submittedPinned = isPinned;
    const submittedFavorite = isFavorite;
    setSaving(true);
    setError('');
    setSuccessMsg('');
    setVersionConflict(false);
    try {
      /** @type {UpdateNoteRequest} */
      const payload = {
        title: submittedTitle.trim(),
        content: submittedContent,
        category: submittedCategory.trim(),
        tags: submittedTags.trim(),
        is_pinned: submittedPinned ? 1 : 0,
        is_favorite: submittedFavorite ? 1 : 0,
        expected_revision: Number(revision),
      };

      const response = await notesService.updateNote(/** @type {string} */ (id), payload);
      if (!isCurrentSave()) return;
      /** @type {NoteItem | undefined} */
      const updated = response?.data?.data?.note;
      const categoryApplied =
        updated?.category !== undefined && latestCategoryRef.current === submittedCategory;
      if (updated) {
        setUpdatedAt(updated.updated_at ?? null);
        setRevision(updated.revision);
        if (categoryApplied) {
          setCategory(updated.category);
        }
      }
      setSavedSnapshot(
        JSON.stringify({
          title: submittedTitle,
          content: submittedContent,
          category: categoryApplied ? updated.category : submittedCategory,
          tags: submittedTags,
          isPinned: submittedPinned,
          isFavorite: submittedFavorite,
        })
      );
      latestFetchGenRef.current += 1;
      setConflictNote(null);
      setVersionConflict(false);
      setSuccessMsg('Note saved successfully!');
      showToast('Note saved successfully');
      setTimeout(() => setSuccessMsg(''), 3000);
    } catch (/** @type {unknown} */ err) {
      if (!isCurrentSave()) return;
      if (isVersionConflictError(err)) {
        setVersionConflict(true);
      }
      setError(getErrorMessage(err, 'Failed to save note'));
    } finally {
      if (isCurrentSave()) {
        setSaving(false);
      }
    }
  };

  const handleFetchLatest = async () => {
    if (saving || fetchingLatest) return;
    const fetchedRouteId = String(id);
    const visitGen = editorVisitRef.current;
    const fetchGen = ++latestFetchGenRef.current;
    const isCurrentFetch = () =>
      isMountedRef.current &&
      activeRouteIdRef.current === fetchedRouteId &&
      editorVisitRef.current === visitGen &&
      latestFetchGenRef.current === fetchGen;

    setFetchingLatest(true);
    setError('');
    setSuccessMsg('');
    try {
      const response = await notesService.getNoteById(/** @type {string} */ (id));
      if (!isCurrentFetch()) return;
      /** @type {NoteItem | undefined} */
      const latest = response?.data?.data?.note;
      if (!latest) {
        setError('Note not found on server.');
        return;
      }
      setConflictNote(latest);
    } catch (err) {
      if (!isCurrentFetch()) return;
      setError(getErrorMessage(err, 'Failed to fetch latest note'));
    } finally {
      if (isCurrentFetch()) {
        setFetchingLatest(false);
      }
    }
  };

  const handleConfirmReconciliation = () => {
    if (!conflictNote || saving || fetchingLatest) return;
    if (!Number.isSafeInteger(conflictNote.revision) || Number(conflictNote.revision) <= 0) {
      setError('The latest server note did not provide a valid revision.');
      return;
    }
    setRevision(conflictNote.revision);
    setUpdatedAt(conflictNote.updated_at || conflictNote.created_at);
    setConflictNote(null);
    setVersionConflict(false);
    setError('');
  };

  const handleUseServerNote = () => {
    if (!conflictNote || saving || fetchingLatest) return;
    if (!Number.isSafeInteger(conflictNote.revision) || Number(conflictNote.revision) <= 0) {
      setError('The latest server note did not provide a valid revision.');
      return;
    }
    applyNoteToEditor(conflictNote);
    setConflictNote(null);
    setVersionConflict(false);
    setError('');
  };

  /**
   * @param {ExportFormat} format
   * @returns {Promise<void>}
   */
  const handleExport = async (format) => {
    try {
      const response = await notesService.exportNote(/** @type {string} */ (id), format);
      if (typeof window !== 'undefined' && window.URL?.createObjectURL) {
        const blob = new Blob([response.data], {
          type: format === 'pdf' ? 'application/pdf' : 'text/plain;charset=utf-8',
        });
        const url = window.URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        const safeTitle = (title || `note-${id}`)
          .trim()
          .replace(/[^\w\s-]/g, '')
          .replace(/\s+/g, '-')
          .toLowerCase() || `note-${id}`;
        link.download = `${safeTitle}.${format}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        showToast(`Exported note as ${format.toUpperCase()}`, 'info');
      }
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to export note'));
    }
  };

  const handleDelete = async () => {
    const deleteLocationKey = location.key;
    setDeleting(true);
    try {
      await notesService.deleteNote(id);
      if (isMountedRef.current && activeLocationKeyRef.current === deleteLocationKey) {
        setConfirmDeleteOpen(false);
        showToast('Note deleted', 'info');
        navigate('/dashboard');
      }
    } catch (err) {
      if (isMountedRef.current && activeLocationKeyRef.current === deleteLocationKey) {
        setError(getErrorMessage(err, 'Failed to delete note'));
        setConfirmDeleteOpen(false);
      }
    } finally {
      if (isMountedRef.current && activeLocationKeyRef.current === deleteLocationKey) setDeleting(false);
    }
  };

  triggerSaveRef.current = () => {
    if (!saving && !fetchingLatest && hasRevision && !hasUnresolvedConflict) {
      handleSave(/** @type {any} */ ({ preventDefault: () => {} }));
    }
  };

  useEffect(() => {
    /** @param {KeyboardEvent} e */
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        triggerSaveRef.current?.();
      } else if (e.key === 'Escape' && focusMode && !confirmDeleteOpen) {
        setFocusMode(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [focusMode, confirmDeleteOpen]);

  useEffect(() => {
    if (!isDirty) return undefined;
    /** @param {BeforeUnloadEvent} e */
    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, [isDirty]);

  if (loading) {
    return (
      <div className="py-24">
        <Spinner size="lg" />
      </div>
    );
  }

  if (loadError || loadedNoteId !== String(id)) {
    return (
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div role="alert" className="p-4 bg-danger-soft border border-danger/20 text-danger rounded-xl text-sm mb-4">
          {loadError || 'Unable to load note.'}
        </div>
        <Button variant="secondary" onClick={() => navigate('/dashboard')}>
          <ArrowLeft size={16} strokeWidth={1.75} />
          <span>Back to Dashboard</span>
        </Button>
      </div>
    );
  }

  return (
    <div
      className={
        focusMode
          ? 'fixed inset-0 z-40 bg-canvas overflow-y-auto px-4 sm:px-6 lg:px-8 py-8'
          : 'max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8'
      }
    >
      <div className={focusMode ? 'max-w-3xl mx-auto' : ''}>
      {/* Action Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 mb-6 pb-4 border-b border-subtle">
        <div className="flex items-center gap-3 min-w-0">
          {!focusMode && (
            <button
              onClick={() => navigate('/dashboard')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-sm font-medium text-muted hover:text-primary hover:bg-surface border border-transparent hover:border-subtle rounded-lg transition-colors duration-150 shrink-0"
              title="Back to dashboard"
            >
              <ArrowLeft size={16} strokeWidth={1.75} />
              <span>Back</span>
            </button>
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display text-xl font-bold text-primary truncate">
                {focusMode ? 'Focus Mode' : 'Edit Note'}
              </h1>
              {isDirty && (
                <span className="px-2 py-0.5 text-[11px] font-medium rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 shrink-0">
                  Unsaved
                </span>
              )}
            </div>
            {updatedAt && (
              <p className="text-xs text-muted whitespace-nowrap" title={formatDate(updatedAt)}>
                Last modified: {formatDate(updatedAt)}
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap md:flex-nowrap items-center gap-2 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setFocusMode((prev) => !prev)}
            title={focusMode ? 'Exit Focus Mode (Esc)' : 'Enter Focus Mode'}
            aria-label={focusMode ? 'Exit Focus Mode' : 'Enter Focus Mode'}
          >
            {focusMode ? <Minimize2 size={15} strokeWidth={1.75} /> : <Maximize2 size={15} strokeWidth={1.75} />}
            <span className="hidden lg:inline">{focusMode ? 'Exit Focus' : 'Focus'}</span>
          </Button>
          {!focusMode && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExport('txt')}
              >
                <Download size={15} strokeWidth={1.75} />
                <span>Export TXT</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleExport('pdf')}
              >
                <Download size={15} strokeWidth={1.75} />
                <span>Export PDF</span>
              </Button>

              <Button
                variant="danger"
                size="sm"
                onClick={() => setConfirmDeleteOpen(true)}
                disabled={deleting}
              >
                <Trash2 size={15} strokeWidth={1.75} />
                <span>{deleting ? 'Deleting...' : 'Delete'}</span>
              </Button>
            </>
          )}

          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || fetchingLatest || !hasRevision || hasUnresolvedConflict}
            title="Save changes (Ctrl+S)"
          >
            <Save size={15} strokeWidth={1.75} />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </Button>
        </div>
      </div>

      {!hasRevision && (
        <div role="alert" className="mb-4 p-3 bg-danger-soft border border-danger/20 text-danger rounded-lg text-sm">
          This API did not provide a note revision. Saving is disabled until a compatible API is available.
        </div>
      )}

      {(error || (versionConflict && !conflictNote)) && (
        <div role="alert" className="mb-4 p-3 bg-danger-soft border border-danger/20 text-danger rounded-lg text-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <span>{error || 'Version conflict unresolved. Fetch the latest note to reconcile before saving.'}</span>
          {versionConflict && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleFetchLatest}
              disabled={fetchingLatest || saving}
            >
              <RefreshCw size={14} strokeWidth={1.75} className={fetchingLatest ? 'animate-spin' : ''} />
              <span>{fetchingLatest ? 'Fetching Latest...' : 'Fetch Latest Note'}</span>
            </Button>
          )}
        </div>
      )}

      {conflictNote && (
        <div className="mb-4 p-4 bg-surface border border-accent/30 rounded-xl shadow-card space-y-3" data-testid="conflict-reconciliation-panel">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-primary">
                Latest Server Version (Revision {conflictNote.revision ?? 'unknown'})
              </h2>
              <p className="text-xs text-muted">
                Your local draft has been preserved below. Selecting &quot;Keep Draft &amp; Use Revision {conflictNote.revision ?? '?'}&quot; discards the server version above so your next save overwrites it—or choose &quot;Use Server Version&quot; to load it instead.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleConfirmReconciliation}
                disabled={saving || fetchingLatest || !Number.isSafeInteger(conflictNote.revision) || Number(conflictNote.revision) <= 0}
              >
                Keep Draft &amp; Use Revision {conflictNote.revision ?? '?'}
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleUseServerNote}
                disabled={saving || fetchingLatest || !Number.isSafeInteger(conflictNote.revision) || Number(conflictNote.revision) <= 0}
              >
                Use Server Version
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setConflictNote(null)}
              >
                Dismiss
              </Button>
            </div>
          </div>
          <div className="p-3 bg-canvas rounded-lg border border-subtle text-xs space-y-1.5">
            <p className="text-primary">
              <span className="font-medium">Title:</span> {conflictNote.title}
            </p>
            <p className="text-muted">
              <span className="font-medium text-primary">Flags:</span>{' '}
              {conflictNote.is_pinned ? 'Pinned' : 'Unpinned'} · {conflictNote.is_favorite ? 'Favorite' : 'Not favorite'}
              {conflictNote.category ? ` · Category: ${conflictNote.category}` : ''}
              {conflictNote.tags ? ` · Tags: ${conflictNote.tags}` : ''}
            </p>
            <div className="text-muted whitespace-pre-wrap break-words max-h-60 overflow-y-auto">
              <span className="font-medium text-primary">Full server content:</span>{' '}
              {formatServerContentWithLinks(conflictNote.content) || '(empty)'}
            </div>
          </div>
        </div>
      )}

      {successMsg && (
        <div className="mb-4 p-3 bg-accent-soft border border-accent/20 text-accent rounded-lg text-sm">
          {successMsg}
        </div>
      )}

      {/* Editor Form */}
      <form onSubmit={handleSave} className="space-y-6 bg-surface p-6 rounded-xl border border-subtle shadow-card">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-end">
          <div className="flex-1 w-full">
            <Input
              label="Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Note title..."
              required
            />
          </div>

          <div className="flex items-center gap-4 mb-2 whitespace-nowrap">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="edit-pin"
                checked={isPinned}
                onChange={(e) => setIsPinned(e.target.checked)}
                className="h-4 w-4 accent-accent rounded border-subtle focus:ring-accent"
              />
              <label htmlFor="edit-pin" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary cursor-pointer">
                <Pin size={14} strokeWidth={1.75} className="text-muted" />
                <span>Pinned to top</span>
              </label>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="edit-favorite"
                checked={isFavorite}
                onChange={(e) => setIsFavorite(e.target.checked)}
                className="h-4 w-4 accent-accent rounded border-subtle focus:ring-accent"
              />
              <label htmlFor="edit-favorite" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary cursor-pointer">
                <Star size={14} strokeWidth={1.75} className="text-muted" />
                <span>Favorite</span>
              </label>
            </div>
          </div>
        </div>

        {!focusMode && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="e.g. Work, Personal"
            />
            <Input
              label="Tags (comma-separated)"
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="e.g. urgent, meeting"
            />
          </div>
        )}

        <div>
          <span className="block text-sm font-medium text-primary mb-1.5">
            Note Content
          </span>
          <NoteEditor
            content={content}
            onChange={(html) => setContent(html)}
          />
          {/* Editor Status Bar */}
          <div className="mt-3 pt-2.5 border-t border-subtle flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <div className="flex items-center gap-3 font-mono">
              <span>{textStats.words} {textStats.words === 1 ? 'word' : 'words'}</span>
              <span>·</span>
              <span>{textStats.chars} chars</span>
              {textStats.readingMinutes > 0 && (
                <>
                  <span>·</span>
                  <span>~{textStats.readingMinutes} min read</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-3">
              <span>
                {isDirty
                  ? 'Unsaved changes'
                  : updatedAt
                    ? `Saved ${formatRelativeTime(updatedAt)}`
                    : 'All changes saved'}
              </span>
              <span className="hidden sm:inline font-mono px-1.5 py-0.5 rounded border border-subtle bg-canvas text-[11px]">
                Ctrl+S
              </span>
            </div>
          </div>
        </div>
      </form>

      {/* Delete Confirmation Dialog */}
      <ConfirmDeleteModal
        isOpen={confirmDeleteOpen}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
        isDeleting={deleting}
      />
      </div>
    </div>
  );
};

export default NoteDetailPage;
