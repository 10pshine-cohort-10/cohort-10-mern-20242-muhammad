import React, { useEffect, useId, useRef } from 'react';
import PropTypes from 'prop-types';
import { X } from 'lucide-react';

const FOCUSABLE_SELECTOR =
  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * @typedef {Object} ModalProps
 * @property {boolean} [isOpen]
 * @property {() => void} [onClose]
 * @property {string} [title]
 * @property {React.ReactNode} [children]
 */

/**
 * Accessible Modal dialog with focus containment, Escape dismissal, and focus restoration.
 * @param {ModalProps} props
 * @returns {JSX.Element | null}
 */
const Modal = ({ isOpen, onClose, title, children }) => {
  const titleId = useId();
  const dialogRef = useRef(/** @type {HTMLDivElement | null} */(null));
  const previousFocusRef = useRef(/** @type {HTMLElement | null} */(null));
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return undefined;

    previousFocusRef.current = /** @type {HTMLElement | null} */ (document.activeElement);
    const dialogNode = dialogRef.current;
    const openDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
    const topmostDialog = openDialogs[openDialogs.length - 1];

    if (dialogNode && topmostDialog === dialogNode) {
      const focusables = dialogNode.querySelectorAll(FOCUSABLE_SELECTOR);
      if (focusables.length > 0) {
        /** @type {HTMLElement} */ (focusables[0]).focus();
      } else {
        dialogNode.focus();
      }
    }

    /** @param {KeyboardEvent} e */
    const handleKeyDown = (e) => {
      const activeDialogs = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
      const activeDialog = activeDialogs[activeDialogs.length - 1];
      if (
        e.key === 'Escape' &&
        !e.defaultPrevented &&
        activeDialog === dialogNode &&
        onCloseRef.current &&
        (!dialogNode || dialogNode.contains(/** @type {Node | null} */ (e.target)))
      ) {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (e.key === 'Tab' && dialogNode && activeDialog === dialogNode) {
        const focusables = Array.from(dialogNode.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
          (el) => !el.hasAttribute('disabled')
        );
        if (focusables.length === 0) return;
        const first = /** @type {HTMLElement} */ (focusables[0]);
        const last = /** @type {HTMLElement} */ (focusables[focusables.length - 1]);

        if (e.shiftKey && (document.activeElement === first || document.activeElement === dialogNode)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      if (previousFocusRef.current && typeof previousFocusRef.current.focus === 'function') {
        const remaining = document.querySelectorAll('[role="dialog"][aria-modal="true"]');
        const top = remaining[remaining.length - 1];
        const previous = previousFocusRef.current;
        if (top && top !== dialogRef.current && !top.contains(previous)) {
          /** @type {HTMLElement} */ (top.querySelector(FOCUSABLE_SELECTOR) || top).focus();
        } else {
          previous.focus();
        }
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-canvas/80 backdrop-blur-sm transition-opacity duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-xl rounded-xl border border-subtle bg-surface text-primary shadow-elevated overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-subtle">
          <h3 id={titleId} className="font-display text-lg font-semibold text-primary">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-muted hover:text-primary hover:bg-canvas transition-colors"
          >
            <X size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

Modal.propTypes = {
  isOpen: PropTypes.bool,
  onClose: PropTypes.func,
  title: PropTypes.string,
  children: PropTypes.node,
};

export default Modal;
