import React, { createContext, useContext, useState, useEffect, useMemo, useCallback } from 'react';
import PropTypes from 'prop-types';

/**
 * @typedef {'light' | 'dark'} ThemeMode
 */

/**
 * @typedef {Object} ThemeContextValue
 * @property {ThemeMode} theme
 * @property {() => void} toggleTheme
 * @property {(theme: ThemeMode) => void} setTheme
 */

/**
 * @typedef {Object} ThemeProviderProps
 * @property {React.ReactNode} children
 * @property {ThemeMode} [initialTheme]
 */

const STORAGE_KEY = 'inkwell-theme';

/** @type {React.Context<ThemeContextValue>} */
const ThemeContext = createContext({
  theme: 'light',
  toggleTheme: () => {},
  setTheme: () => {},
});

const getInitialTheme = () => {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // Ignore localStorage access errors in restricted environments
  }
  return 'light';
};

/**
 * Provides theme state and toggle helpers to descendants.
 * @param {ThemeProviderProps} props
 * @returns {JSX.Element}
 */
export const ThemeProvider = ({ children, initialTheme }) => {
  const [theme, setTheme] = useState(() => initialTheme || getInitialTheme());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
    try {
      window.localStorage.setItem(STORAGE_KEY, theme);
    } catch {
      // Ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const value = useMemo(
    () => ({ theme, toggleTheme, setTheme }),
    [theme, toggleTheme]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
};

ThemeProvider.propTypes = {
  children: PropTypes.node,
  initialTheme: PropTypes.string,
};

export const useTheme = () => useContext(ThemeContext);

export default ThemeContext;
