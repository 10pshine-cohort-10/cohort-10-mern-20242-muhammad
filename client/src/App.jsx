import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { useAuth } from './hooks/useAuth';
import { useDebounce } from './hooks/useDebounce';
import * as notesService from './services/notesService';
import Navbar from './components/common/Navbar';
import CommandPalette from './components/common/CommandPalette';
import KeyboardShortcutsModal from './components/common/KeyboardShortcutsModal';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NoteDetailPage from './pages/NoteDetailPage';
import ProfilePage from './pages/ProfilePage';

/**
 * @typedef {Object} PaletteState
 * @property {number | null} userId
 * @property {import('./services/notesService').NoteItem[]} notes
 */

/**
 * Application route shell with user-scoped command palette.
 * @returns {JSX.Element}
 */
function AppRoutes() {
  const [commandOpen, setCommandOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [paletteQuery, setPaletteQuery] = useState('');
  const debouncedPaletteQuery = useDebounce(paletteQuery, 200);
  const [paletteState, setPaletteState] = useState(
    /** @type {PaletteState} */ ({ userId: null, notes: [] })
  );
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const isAuthPage = location.pathname === '/login' || location.pathname === '/register';

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setPaletteState({ userId: null, notes: [] });
      setCommandOpen(false);
      setPaletteQuery('');
      return undefined;
    }

    if (!commandOpen) return undefined;

    let ignore = false;
    const currentUserId = user.id;
    const params = debouncedPaletteQuery.trim()
      ? { search: debouncedPaletteQuery.trim(), limit: 20 }
      : { limit: 20 };

    notesService
      .getNotes(params)
      .then(
        /**
         * @param {import('./services/notesService').NotesApiEnvelope<{ notes: import('./services/notesService').NoteItem[], pagination: import('./services/notesService').PaginationMeta }>} res
         */
        (res) => {
          if (!ignore) {
            setPaletteState({
              userId: currentUserId,
              notes: res?.data?.data?.notes || [],
            });
          }
        }
      )
      .catch(() => {});
    return () => {
      ignore = true;
    };
  }, [commandOpen, debouncedPaletteQuery, isAuthenticated, user?.id]);

  useEffect(() => {
    /**
     * Toggle command palette on Ctrl+K / Cmd+K and shortcuts cheatsheet on '?'.
     * @param {KeyboardEvent} e
     */
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isAuthenticated) {
          setShortcutsOpen(false);
          setCommandOpen((prev) => !prev);
        }
        return;
      }

      if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && isAuthenticated) {
        const target = /** @type {HTMLElement | null} */ (e.target);
        const tag = target?.tagName?.toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
          return;
        }
        e.preventDefault();
        setCommandOpen(false);
        setPaletteQuery('');
        setShortcutsOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthenticated]);

  const scopedPaletteNotes =
    isAuthenticated && user?.id && paletteState.userId === user.id ? paletteState.notes : [];

  return (
    <div className="min-h-screen bg-canvas text-primary transition-colors duration-200">
      {!isAuthPage && (
        <Navbar
          onOpenCommandPalette={() => {
            setShortcutsOpen(false);
            setCommandOpen(true);
          }}
          onOpenShortcuts={() => {
            setCommandOpen(false);
            setPaletteQuery('');
            setShortcutsOpen(true);
          }}
        />
      )}
      <CommandPalette
        isOpen={isAuthenticated && commandOpen}
        onClose={() => {
          setCommandOpen(false);
          setPaletteQuery('');
        }}
        notes={scopedPaletteNotes}
        onQueryChange={setPaletteQuery}
        onNewNote={() => navigate('/dashboard?new=1')}
      />
      <KeyboardShortcutsModal
        isOpen={isAuthenticated && shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />
      <main>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <DashboardPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/notes/:id"
            element={
              <ProtectedRoute>
                <NoteDetailPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </main>
    </div>
  );
}

/**
 * Root application component.
 * @returns {JSX.Element}
 */
export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
