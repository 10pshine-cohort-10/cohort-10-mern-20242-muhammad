import React, { useState, useEffect } from 'react';
import PropTypes from 'prop-types';
import { Search, X, Pin, Star, LayoutGrid, List } from 'lucide-react';
import { useDebounce } from '../../hooks/useDebounce';

/**
 * @typedef {'all' | 'pinned' | 'favorite'} SearchFilterOption
 */

/**
 * @typedef {'newest' | 'oldest' | 'updated_asc' | 'created_desc' | 'created_asc' | 'title'} SearchSortOption
 */

/**
 * @typedef {Object} SearchFilterPayload
 * @property {string} search
 * @property {'true' | undefined} pinned
 * @property {'true' | undefined} favorite
 * @property {SearchSortOption} sort
 */

/**
 * @typedef {Object} SearchBarProps
 * @property {(payload: SearchFilterPayload) => void} onFilterChange
 * @property {SearchFilterOption} [activeFilter]
 * @property {(filter: SearchFilterOption) => void} [onFilterSelect]
 * @property {'grid' | 'list'} [viewMode]
 * @property {(mode: 'grid' | 'list') => void} [onViewModeChange]
 */

/**
 * Search, sort, and collection filter bar for notes.
 * @param {SearchBarProps} props
 * @returns {JSX.Element}
 */
const SearchBar = ({
  onFilterChange,
  activeFilter = 'all',
  onFilterSelect,
  viewMode = 'grid',
  onViewModeChange,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [sortBy, setSortBy] = useState(/** @type {SearchSortOption} */ ('newest'));
  const pinnedOnly = activeFilter === 'pinned';
  const favoriteOnly = activeFilter === 'favorite';

  const debouncedSearch = useDebounce(searchTerm, 300);

  useEffect(() => {
    onFilterChange({
      search: debouncedSearch,
      pinned: pinnedOnly ? 'true' : undefined,
      favorite: favoriteOnly ? 'true' : undefined,
      sort: sortBy,
    });
  }, [debouncedSearch, pinnedOnly, favoriteOnly, sortBy, onFilterChange]);

  const handleTogglePinned = () => {
    onFilterSelect?.(pinnedOnly ? 'all' : 'pinned');
  };

  const handleToggleFavorite = () => {
    onFilterSelect?.(favoriteOnly ? 'all' : 'favorite');
  };

  return (
    <div className="bg-surface p-4 rounded-xl border border-subtle shadow-card space-y-3 transition-colors duration-150">
      <div className="flex flex-col sm:flex-row gap-3">
        {/* Search Input */}
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted">
            <Search size={16} strokeWidth={1.75} />
          </div>
          <input
            type="text"
            placeholder="Search notes by title or content..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-9 py-2 bg-surface text-primary placeholder:text-muted border border-subtle rounded-lg focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent text-sm transition-colors duration-150"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm('')}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-muted hover:text-primary transition-colors duration-150"
              aria-label="Clear search"
            >
              <X size={16} strokeWidth={1.75} />
            </button>
          )}
        </div>

        {/* Sort Select */}
        <div className="flex items-center gap-2">
          <label htmlFor="sort-select" className="text-xs font-medium text-muted whitespace-nowrap">
            Sort by
          </label>
          <select
            id="sort-select"
            value={sortBy}
            onChange={(e) => setSortBy(/** @type {SearchSortOption} */ (e.target.value))}
            className="border border-subtle rounded-lg px-3 py-2 text-sm bg-surface text-primary focus:outline-none focus:ring-2 focus:ring-accent focus:border-accent transition-colors duration-150"
          >
            <option value="newest" className="bg-surface text-primary">Newest First</option>
            <option value="oldest" className="bg-surface text-primary">Oldest First</option>
            <option value="created_desc" className="bg-surface text-primary">Created (Newest)</option>
            <option value="created_asc" className="bg-surface text-primary">Created (Oldest)</option>
            <option value="title" className="bg-surface text-primary">Title (A-Z)</option>
          </select>

          {onViewModeChange && (
            <div className="inline-flex p-0.5 rounded-lg border border-subtle bg-canvas" role="group" aria-label="View layout">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                aria-label="Grid view"
                aria-pressed={viewMode === 'grid'}
                title="Grid view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:text-primary'
                }`}
              >
                <LayoutGrid size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('list')}
                aria-label="List view"
                aria-pressed={viewMode === 'list'}
                title="List view"
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'list'
                    ? 'bg-accent-soft text-accent'
                    : 'text-muted hover:text-primary'
                }`}
              >
                <List size={15} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        <span className="text-xs font-medium text-muted mr-1">
          Filter:
        </span>
        <button
          type="button"
          onClick={() => onFilterSelect?.('all')}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors duration-150 ${!pinnedOnly && !favoriteOnly
            ? 'bg-accent-soft text-accent border-accent/30'
            : 'bg-canvas text-muted border-subtle hover:text-primary'
            }`}
        >
          All Notes
        </button>
        <button
          type="button"
          onClick={handleTogglePinned}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors duration-150 ${pinnedOnly
            ? 'bg-accent-soft text-accent border-accent/30'
            : 'bg-canvas text-muted border-subtle hover:text-primary'
            }`}
        >
          <Pin size={14} strokeWidth={1.75} />
          <span>Pinned Only</span>
        </button>
        <button
          type="button"
          onClick={handleToggleFavorite}
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium border transition-colors duration-150 ${favoriteOnly
            ? 'bg-accent-soft text-accent border-accent/30'
            : 'bg-canvas text-muted border-subtle hover:text-primary'
            }`}
        >
          <Star size={14} strokeWidth={1.75} />
          <span>Favorites</span>
        </button>
      </div>
    </div>
  );
};

SearchBar.propTypes = {
  onFilterChange: PropTypes.func,
  activeFilter: PropTypes.oneOf(['all', 'pinned', 'favorite']),
  onFilterSelect: PropTypes.func,
  viewMode: PropTypes.oneOf(['grid', 'list']),
  onViewModeChange: PropTypes.func,
};

export default SearchBar;
