import React from 'react';
import PropTypes from 'prop-types';
import Modal from './Modal';

const SHORTCUTS = [
  { keys: ['Ctrl', 'K'], description: 'Open command palette & quick search' },
  { keys: ['Ctrl', 'S'], description: 'Save current note in editor' },
  { keys: ['Esc'], description: 'Exit focus mode or close open modal' },
  { keys: ['?'], description: 'Toggle keyboard shortcuts cheatsheet' },
];

/**
 * @typedef {Object} KeyboardShortcutsModalProps
 * @property {boolean} isOpen
 * @property {() => void} onClose
 */

/**
 * Displays available keyboard shortcuts in an accessible dialog.
 * @param {KeyboardShortcutsModalProps} props
 * @returns {JSX.Element}
 */
const KeyboardShortcutsModal = ({ isOpen, onClose }) => {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Keyboard Shortcuts">
      <div className="space-y-3">
        <p className="text-xs text-muted">
          Use these shortcuts anywhere in Inkwell to navigate and edit faster.
        </p>
        <div className="divide-y divide-subtle rounded-xl border border-subtle bg-canvas overflow-hidden">
          {SHORTCUTS.map((item) => (
            <div
              key={item.description}
              className="flex items-center justify-between gap-4 px-4 py-3 text-sm"
            >
              <span className="text-primary">{item.description}</span>
              <span className="flex items-center gap-1 shrink-0">
                {item.keys.map((key) => (
                  <kbd
                    key={key}
                    className="px-2 py-0.5 text-xs font-mono font-medium rounded-md border border-subtle bg-surface text-primary shadow-sm"
                  >
                    {key}
                  </kbd>
                ))}
              </span>
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
};

KeyboardShortcutsModal.propTypes = {
  isOpen: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
};

export default KeyboardShortcutsModal;
