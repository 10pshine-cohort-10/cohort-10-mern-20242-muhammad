import React, { createContext, useState, useEffect, useMemo, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { getMe } from '../services/authService';

/**
 * @typedef {Object} AuthUser
 * @property {number} id
 * @property {string} [name]
 * @property {string} username
 * @property {string} email
 */

/**
 * @typedef {Object} AuthContextValue
 * @property {AuthUser | null} user
 * @property {(user: AuthUser | null) => void} setUser
 * @property {boolean} loading
 * @property {boolean} isAuthenticated
 * @property {string | null} authError
 * @property {() => void} retryAuth
 */

/** @type {React.Context<AuthContextValue>} */
const AuthContext = createContext(/** @type {AuthContextValue} */ ({
  user: null,
  setUser: () => {},
  loading: true,
  isAuthenticated: false,
  authError: null,
  retryAuth: () => {},
}));

/**
 * @param {{ children?: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(/** @type {AuthUser | null} */ (null));
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(/** @type {string | null} */ (null));
  const [retryCount, setRetryCount] = useState(0);
  const startupSupersededRef = useRef(false);

  /**
   * Explicitly update the authenticated user and mark startup probe superseded.
   * @param {AuthUser | null} nextUser
   * @returns {void}
   */
  const setUser = useCallback((/** @type {AuthUser | null} */ nextUser) => {
    startupSupersededRef.current = true;
    setUserState(nextUser);
    if (nextUser) setAuthError(null);
    setLoading(false);
  }, []);

  const retryAuth = useCallback(() => setRetryCount((count) => count + 1), []);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setAuthError(null);
    const checkAuth = async () => {
      try {
        const response = await getMe();
        if (isMounted && !startupSupersededRef.current && response?.data?.data?.user) {
          setUserState(response.data.data.user);
        }
      } catch (error) {
        if (isMounted && !startupSupersededRef.current) {
          const response = error && typeof error === 'object' && 'response' in error
            ? error.response
            : null;
          const status = response && typeof response === 'object' && 'status' in response &&
            typeof response.status === 'number' ? response.status : undefined;
          if (status === 401) {
            setUserState(null);
          } else {
            setAuthError('Could not connect to the server to verify your session.');
          }
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    checkAuth();
    return () => {
      isMounted = false;
    };
  }, [retryCount]);

  const value = useMemo(
    () => ({
      user,
      setUser,
      loading,
      isAuthenticated: !!user,
      authError,
      retryAuth,
    }),
    [user, setUser, loading, authError, retryAuth]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
};

AuthProvider.propTypes = {
  children: PropTypes.node,
};

export default AuthContext;
