import React from 'react';
import PropTypes from 'prop-types';
import { Link } from 'react-router-dom';
import { Pin, Star, Trash2, Clock } from 'lucide-react';
import { formatDate, formatRelativeTime, truncateText } from '../../utils/helpers';

/**
 * Pick a consistent subtle accent dot color for a category label.
 * @param {string} category
 * @returns {string}
 */
const getCategoryDotClass = (category) => {
  const palette = [
    'bg-emerald-500',
    'bg-sky-500',
    'bg-amber-500',
    'bg-rose-500',
    'bg-violet-500',
    'bg-teal-500',
  ];
  let hash = 0;
  for (let i = 0; i < category.length; i += 1) {
    hash = (hash * 31 + category.charCodeAt(i)) % palette.length;
  }
  return palette[Math.abs(hash) % palette.length];
};

/**
 * @typedef {import('../../services/notesService').NoteItem} NoteItem
 */

/**
 * @typedef {Object} NoteCardProps
 * @property {NoteItem} note
 * @property {'grid' | 'list'} [viewMode]
 * @property {(id: number | string) => void} [onDelete]
 * @property {(id: number | string, isPinned: boolean, revision: number) => void} [onPin]
 * @property {(id: number | string, isFavorite: boolean, revision: number) => void} [onFavorite]
 * @property {React.MouseEventHandler<HTMLElement>} [onClick]
 * @property {boolean} [canMutateFlags]
 */

/**
 * Note summary card with pin, favorite, delete, and navigation actions.
 * @param {NoteCardProps} props
 * @returns {JSX.Element}
 */
const NoteCard = ({ note, viewMode = 'grid', onDelete, onPin, onFavorite, onClick, canMutateFlags = false }) => {
  const isPinned = Boolean(note.is_pinned);
  const isFavorite = Boolean(note.is_favorite);
  const hasValidRevision = Number.isSafeInteger(note.revision) && Number(note.revision) > 0;
  const tagList = note.tags
    ? String(note.tags)
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
    : [];

  const visibleTags = tagList.slice(0, 3);
  const extraTagCount = Math.max(0, tagList.length - visibleTags.length);
  const timestamp = note.updated_at || note.created_at;

  const isList = viewMode === 'list';

  return (
    <article
      onClick={onClick}
      className={`group relative flex ${
        isList ? 'flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4' : 'flex-col justify-between p-5'
      } rounded-xl border bg-surface shadow-card hover:border-accent hover:shadow-elevated hover:-translate-y-0.5 transition-all duration-150 cursor-pointer ${
        isPinned ? 'border-accent/50' : 'border-subtle'
      }`}
    >
      <div className={isList ? 'flex-1 min-w-0' : ''}>
        <div className="flex items-start justify-between gap-2 mb-2">
          <h4 className="font-display text-base font-semibold text-primary group-hover:text-accent transition-colors duration-150 line-clamp-1">
            <Link
              to={`/notes/${note.id}`}
              onClick={(e) => e.stopPropagation()}
              className="focus:outline-none focus:underline"
            >
              {note.title}
            </Link>
          </h4>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={!canMutateFlags || !hasValidRevision}
              onClick={(e) => {
                e.stopPropagation();
                onFavorite?.(note.id, isFavorite, note.revision);
              }}
              className={`p-1.5 rounded-lg transition-colors duration-150 ${
                isFavorite
                  ? 'text-accent bg-accent-soft'
                  : 'text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-primary hover:bg-canvas'
              }`}
              title={!canMutateFlags ? 'Unavailable while the API lacks conditional update support' : (isFavorite ? 'Remove from favorites' : 'Add to favorites')}
              aria-label={isFavorite ? 'Unfavorite note' : 'Favorite note'}
            >
              <Star
                size={16}
                strokeWidth={1.75}
                className={isFavorite ? 'fill-current' : ''}
              />
            </button>
            <button
              type="button"
              disabled={!canMutateFlags || !hasValidRevision}
              onClick={(e) => {
                e.stopPropagation();
                onPin?.(note.id, isPinned, note.revision);
              }}
              className={`p-1.5 rounded-lg transition-colors duration-150 ${
                isPinned
                  ? 'text-accent bg-accent-soft'
                  : 'text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-primary hover:bg-canvas'
              }`}
              title={!canMutateFlags ? 'Unavailable while the API lacks conditional update support' : (isPinned ? 'Unpin note' : 'Pin note to top')}
              aria-label={isPinned ? 'Unpin note' : 'Pin note'}
            >
              <Pin size={16} strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {(note.category || tagList.length > 0) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
            {note.category && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium bg-accent-soft text-accent rounded-md">
                <span className={`w-1.5 h-1.5 rounded-full ${getCategoryDotClass(note.category)}`} aria-hidden="true" />
                <span>{note.category}</span>
              </span>
            )}
            {visibleTags.map((tag) => (
              <span
                key={tag}
                className="px-2 py-0.5 text-xs bg-canvas text-muted border border-subtle rounded-md"
              >
                #{tag}
              </span>
            ))}
            {extraTagCount > 0 && (
              <span className="px-1.5 py-0.5 text-[11px] font-mono bg-canvas text-muted border border-subtle rounded-md">
                +{extraTagCount}
              </span>
            )}
          </div>
        )}

        <p className={`text-sm text-muted leading-relaxed ${isList ? 'line-clamp-1 mb-0' : 'line-clamp-3 mb-4'}`}>
          {truncateText(note.content, isList ? 140 : 120)}
        </p>
      </div>

      <div
        className={`flex items-center justify-between text-xs text-muted ${
          isList ? 'sm:shrink-0 sm:gap-3 pt-2 sm:pt-0 border-t sm:border-t-0 border-subtle' : 'pt-3 border-t border-subtle'
        }`}
      >
        <span
          className="inline-flex items-center gap-1.5"
          title={formatDate(timestamp)}
        >
          <Clock size={12} strokeWidth={1.75} aria-hidden="true" />
          <span>{formatRelativeTime(timestamp)}</span>
        </span>
        <div className="flex items-center space-x-1">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete?.(note.id);
            }}
            className="p-1.5 text-muted opacity-0 group-hover:opacity-100 focus:opacity-100 hover:text-danger hover:bg-danger-soft rounded-md transition-all duration-150"
            title="Delete note"
            aria-label="Delete note"
          >
            <Trash2 size={16} strokeWidth={1.75} />
          </button>
        </div>
      </div>
    </article>
  );
};

NoteCard.propTypes = {
  note: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
    title: PropTypes.string,
    content: PropTypes.string,
    category: PropTypes.string,
    tags: PropTypes.oneOfType([PropTypes.string, PropTypes.array]),
    is_pinned: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]),
    is_favorite: PropTypes.oneOfType([PropTypes.bool, PropTypes.number]),
    revision: PropTypes.number,
    created_at: PropTypes.string,
    updated_at: PropTypes.string,
  }),
  viewMode: PropTypes.oneOf(['grid', 'list']),
  onDelete: PropTypes.func,
  onPin: PropTypes.func,
  onFavorite: PropTypes.func,
  onClick: PropTypes.func,
};

export default NoteCard;
