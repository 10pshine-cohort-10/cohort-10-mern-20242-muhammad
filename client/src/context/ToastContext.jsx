import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import PropTypes from 'prop-types';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';

/**
 * @typedef {'success' | 'error' | 'info'} ToastVariant
 * @typedef {{ id: number, message: string, variant: ToastVariant }} ToastItem
 * @typedef {{ showToast: (message: string, variant?: ToastVariant) => void }} ToastContextValue
 */

const ToastContext = createContext(
  /** @type {ToastContextValue} */ ({
    showToast: () => {},
  })
);

/**
 * Provides floating bottom-right toast notifications across the app.
 * @param {{ children: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const ToastProvider = ({ children }) => {
  const [toasts, setToasts] = useState(/** @type {ToastItem[]} */ ([]));
  /** @type {React.MutableRefObject<number>} */
  const nextIdRef = useRef(1);
  /** @type {React.MutableRefObject<Map<number, ReturnType<typeof setTimeout>>>} */
  const timersRef = useRef(new Map());

  const dismissToast = useCallback((/** @type {number} */ id) => {
    const timer = timersRef.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const showToast = useCallback(
    (/** @type {string} */ message, /** @type {ToastVariant} */ variant = 'success') => {
      if (!message) return;
      const id = nextIdRef.current++;
      setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
      const timer = setTimeout(() => {
        timersRef.current.delete(id);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, 3500);
      timersRef.current.set(id, timer);
    },
    []
  );

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => clearTimeout(timer));
      timers.clear();
    };
  }, []);

  /** @param {ToastVariant} variant */
  const renderIcon = (variant) => {
    if (variant === 'error') {
      return <AlertCircle size={16} strokeWidth={1.75} className="text-danger shrink-0" aria-hidden="true" />;
    }
    if (variant === 'info') {
      return <Info size={16} strokeWidth={1.75} className="text-accent shrink-0" aria-hidden="true" />;
    }
    return <CheckCircle2 size={16} strokeWidth={1.75} className="text-emerald-500 shrink-0" aria-hidden="true" />;
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          aria-atomic="false"
          className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2.5rem)] pointer-events-none"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              role="status"
              className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-subtle bg-surface text-primary shadow-elevated text-sm transition-all duration-150"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                {renderIcon(toast.variant)}
                <span className="truncate">{toast.message}</span>
              </div>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label="Dismiss notification"
                className="p-1 rounded-md text-muted hover:text-primary hover:bg-canvas transition-colors shrink-0"
              >
                <X size={14} strokeWidth={1.75} aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}
    </ToastContext.Provider>
  );
};

ToastProvider.propTypes = {
  children: PropTypes.node.isRequired,
};

/** @returns {ToastContextValue} */
export const useToast = () => useContext(ToastContext);
