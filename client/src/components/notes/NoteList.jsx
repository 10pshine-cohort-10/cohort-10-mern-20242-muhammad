import React from 'react';
import PropTypes from 'prop-types';
import { FileText, Plus } from 'lucide-react';
import NoteCard from './NoteCard';
import Button from '../common/Button';

/** @typedef {import('../../services/notesService').NoteItem} NoteItem */
/**
 * @typedef {Object} NoteListProps
 * @property {NoteItem[]} [notes]
 * @property {boolean} [loading]
 * @property {'grid' | 'list'} [viewMode]
 * @property {(id: number | string) => void} [onDelete]
 * @property {(id: number | string, current: boolean, revision: number) => void} [onPin]
 * @property {(id: number | string, current: boolean, revision: number) => void} [onFavorite]
 * @property {(id: number | string) => void} [onNoteClick]
 * @property {() => void} [onCreateNote]
 * @property {boolean} [canMutateFlags]
 */

const SKELETON_ITEMS = [1, 2, 3, 4, 5, 6];

/** @param {NoteListProps} props */
const NoteList = ({
  notes = [],
  loading = false,
  viewMode = 'grid',
  onDelete,
  onPin,
  onFavorite,
  onNoteClick,
  onCreateNote,
  canMutateFlags = false,
}) => {
  if (loading) {
    return (
      <div
        role="status"
        aria-label="Loading notes"
        className={
          viewMode === 'list'
            ? 'flex flex-col gap-3'
            : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
        }
      >
        {SKELETON_ITEMS.map((item) => (
          <div
            key={item}
            className="p-5 rounded-xl border border-subtle bg-surface shadow-card animate-pulse space-y-3"
          >
            <div className="flex items-center justify-between gap-3">
              <div className="h-4 w-2/3 rounded bg-canvas" />
              <div className="h-4 w-10 rounded bg-canvas" />
            </div>
            <div className="flex items-center gap-2">
              <div className="h-5 w-16 rounded-md bg-canvas" />
              <div className="h-5 w-12 rounded-md bg-canvas" />
            </div>
            <div className="space-y-2 pt-1">
              <div className="h-3 w-full rounded bg-canvas" />
              <div className="h-3 w-5/6 rounded bg-canvas" />
            </div>
            <div className="pt-3 border-t border-subtle flex items-center justify-between">
              <div className="h-3 w-20 rounded bg-canvas" />
              <div className="h-3 w-6 rounded bg-canvas" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (notes.length === 0) {
    return (
      <div className="text-center py-16 px-4 bg-surface rounded-xl border border-subtle shadow-card">
        <div className="w-12 h-12 rounded-full bg-accent-soft text-accent flex items-center justify-center mx-auto mb-4">
          <FileText size={20} strokeWidth={1.75} />
        </div>
        <h3 className="font-display text-lg font-semibold text-primary mb-1">
          No notes found
        </h3>
        <p className="text-muted text-sm max-w-sm mx-auto mb-5">
          Create your first note to start organizing your thoughts, or adjust your search filters.
        </p>
        {onCreateNote && (
          <Button onClick={onCreateNote} variant="primary" size="md">
            <Plus size={16} strokeWidth={1.75} />
            <span>Create a note</span>
          </Button>
        )}
      </div>
    );
  }

  return (
    <div
      className={
        viewMode === 'list'
          ? 'flex flex-col gap-3'
          : 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4'
      }
    >
      {notes.map((note) => (
        <NoteCard
          key={note.id}
          note={note}
          viewMode={viewMode}
          onDelete={onDelete}
          onPin={onPin}
          onFavorite={onFavorite}
          canMutateFlags={canMutateFlags}
          onClick={() => onNoteClick?.(note.id)}
        />
      ))}
    </div>
  );
};

NoteList.propTypes = {
  notes: PropTypes.arrayOf(PropTypes.object),
  loading: PropTypes.bool,
  viewMode: PropTypes.oneOf(['grid', 'list']),
  onDelete: PropTypes.func,
  onPin: PropTypes.func,
  onFavorite: PropTypes.func,
  onNoteClick: PropTypes.func,
  onCreateNote: PropTypes.func,
  canMutateFlags: PropTypes.bool,
};

export default NoteList;
