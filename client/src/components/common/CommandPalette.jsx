import React, { useState, useEffect, useMemo, useRef } from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { Search, Plus, User, SunMedium, FileText, X } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

const normalizeSearchText = (value = '') => value
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase();

/**
 * @typedef {Object} CommandNoteItem
 * @property {number | string} id
 * @property {string} title
 * @property {string} [content_text]
 */

/**
 * @typedef {Object} CommandPaletteProps
 * @property {boolean} [isOpen]
 * @property {() => void} onClose
 * @property {CommandNoteItem[]} [notes]
 * @property {() => void} [onNewNote]
 * @property {(query: string) => void} [onQueryChange]
 */

/**
 * Keyboard-accessible command palette for quick navigation, theme toggling, and note search.
 * @param {CommandPaletteProps} props
 * @returns {JSX.Element | null}
 */
const CommandPalette = ({ isOpen, onClose, notes = [], onNewNote, onQueryChange }) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const dialogRef = useRef(/** @type {HTMLDivElement | null} */ (null));
  const inputRef = useRef(/** @type {HTMLInputElement | null} */ (null));
  const previousFocusRef = useRef(/** @type {HTMLElement | null} */ (null));
  const navigate = useNavigate();
  const { toggleTheme } = useTheme();

  useEffect(() => {
    if (isOpen) {
      previousFocusRef.current = /** @type {HTMLElement | null} */ (document.activeElement);
      setQuery('');
      onQueryChange?.('');
      setActiveIndex(0);
      inputRef.current?.focus();
      return () => {
        if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
          previousFocusRef.current.focus();
        }
      };
    }
    return undefined;
  }, [isOpen, onQueryChange]);

  const items = useMemo(() => {
    const q = normalizeSearchText(query.trim());
    const actions = [
      {
        id: 'action-new',
        label: 'New note',
        type: 'Action',
        icon: Plus,
        onSelect: () => {
          onClose();
          if (onNewNote) onNewNote();
          else navigate('/dashboard');
        },
      },
      {
        id: 'action-profile',
        label: 'Go to Profile Settings',
        type: 'Navigation',
        icon: User,
        onSelect: () => {
          onClose();
          navigate('/profile');
        },
      },
      {
        id: 'action-theme',
        label: 'Toggle color theme',
        type: 'Appearance',
        icon: SunMedium,
        onSelect: () => {
          toggleTheme();
          onClose();
        },
      },
    ].filter((a) => !q || a.label.toLowerCase().includes(q));

    const matchingNotes = notes
      .filter(
        (n) =>
          !q ||
          normalizeSearchText(n.title).includes(q) ||
          normalizeSearchText(n.content_text).includes(q)
      )
      .slice(0, 5)
      .map((n) => ({
        id: `note-${n.id}`,
        label: n.title,
        type: 'Note',
        icon: FileText,
        onSelect: () => {
          onClose();
          navigate(`/notes/${n.id}`);
        },
      }));

    return [...actions, ...matchingNotes];
  }, [query, notes, navigate, onClose, onNewNote, toggleTheme]);

  useEffect(() => {
    setActiveIndex(0);
  }, [items.length]);

  if (!isOpen) return null;

  /** @param {React.KeyboardEvent<HTMLDivElement>} e */
  const handleKeyDown = (e) => {
    if (e.key === 'Tab' && dialogRef.current) {
      const focusables = Array.from(dialogRef.current.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
        (el) => !el.hasAttribute('disabled')
      );
      if (focusables.length > 0) {
        const first = /** @type {HTMLElement} */ (focusables[0]);
        const last = /** @type {HTMLElement} */ (focusables[focusables.length - 1]);
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      inputRef.current?.focus();
      setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      inputRef.current?.focus();
      setActiveIndex((prev) => (items.length ? (prev - 1 + items.length) % items.length : 0));
    } else if (e.key === 'Enter' && e.target === inputRef.current && items[activeIndex]) {
      e.preventDefault();
      items[activeIndex].onSelect();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    }
  };

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-canvas/80 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      aria-describedby="command-palette-active-item"
      onKeyDown={handleKeyDown}
    >
      <div className="w-full max-w-lg rounded-xl border border-subtle bg-surface text-primary shadow-elevated overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3 border-b border-subtle">
          <Search size={18} strokeWidth={1.75} className="text-muted shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              const val = e.target.value;
              setQuery(val);
              onQueryChange?.(val);
            }}
            placeholder="Type a command or search notes..."
            className="w-full bg-transparent text-sm text-primary placeholder:text-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="p-1 rounded-md text-muted hover:text-primary"
          >
            <X size={16} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {items.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">No matching commands or notes</p>
          ) : (
            items.map((item, idx) => {
              const Icon = item.icon;
              const isSelected = idx === activeIndex;
              return (
                <button
                  key={item.id}
                  id={`command-palette-item-${idx}`}
                  type="button"
                  onClick={item.onSelect}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${isSelected
                    ? 'bg-accent-soft text-accent'
                    : 'text-primary hover:bg-canvas'
                    }`}
                >
                  <span className="flex items-center gap-2.5 truncate">
                    <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                    <span className="truncate font-medium">{item.label}</span>
                  </span>
                  <span className="text-[11px] font-mono text-muted ml-2 shrink-0">
                    {item.type}
                  </span>
                </button>
              );
            })
          )}
        </div>
        <span id="command-palette-active-item" className="sr-only" aria-live="polite" aria-atomic="true">
          {items[activeIndex]
            ? `Selected ${activeIndex + 1} of ${items.length}: ${items[activeIndex].label}`
            : 'No result selected'}
        </span>
      </div>
    </div>
  );
};

CommandPalette.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  notes: PropTypes.arrayOf(PropTypes.object),
  onNewNote: PropTypes.func,
  onQueryChange: PropTypes.func,
};

export default CommandPalette;
