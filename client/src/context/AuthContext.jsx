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
 */

/** @type {React.Context<AuthContextValue>} */
const AuthContext = createContext(/** @type {AuthContextValue} */ ({
  user: null,
  setUser: () => {},
  loading: true,
  isAuthenticated: false,
}));

/**
 * @param {{ children?: React.ReactNode }} props
 * @returns {JSX.Element}
 */
export const AuthProvider = ({ children }) => {
  const [user, setUserState] = useState(/** @type {AuthUser | null} */ (null));
  const [loading, setLoading] = useState(true);
  const startupSupersededRef = useRef(false);

  /**
   * Explicitly update the authenticated user and mark startup probe superseded.
   * @param {AuthUser | null} nextUser
   * @returns {void}
   */
  const setUser = useCallback((nextUser) => {
    startupSupersededRef.current = true;
    setUserState(nextUser);
    setLoading(false);
  }, []);

  useEffect(() => {
    let isMounted = true;
    const checkAuth = async () => {
      try {
        const response = await getMe();
        if (isMounted && !startupSupersededRef.current && response?.data?.data?.user) {
          setUserState(response.data.data.user);
        }
      } catch {
        if (isMounted && !startupSupersededRef.current) {
          setUserState(null);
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
  }, []);

  const value = useMemo(
    () => ({
      user,
      setUser,
      loading,
      isAuthenticated: !!user,
    }),
    [user, setUser, loading]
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
