import React, { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { useAuth } from './hooks/useAuth';
import * as notesService from './services/notesService';
import Navbar from './components/common/Navbar';
import CommandPalette from './components/common/CommandPalette';
import ProtectedRoute from './components/common/ProtectedRoute';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import NoteDetailPage from './pages/NoteDetailPage';
import ProfilePage from './pages/ProfilePage';

function AppRoutes() {
  const [commandOpen, setCommandOpen] = useState(false);
  const [paletteState, setPaletteState] = useState({ userId: null, notes: [] });
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated || !user?.id) {
      setPaletteState({ userId: null, notes: [] });
      setCommandOpen(false);
      return undefined;
    }

    if (!commandOpen) return undefined;

    let ignore = false;
    const currentUserId = user.id;
    notesService
      .getNotes({ limit: 20 })
      .then((res) => {
        if (!ignore) {
          setPaletteState({
            userId: currentUserId,
            notes: res?.data?.data?.notes || [],
          });
        }
      })
      .catch(() => { });
    return () => {
      ignore = true;
    };
  }, [commandOpen, isAuthenticated, user?.id]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isAuthenticated) {
          setCommandOpen((prev) => !prev);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isAuthenticated]);

  const scopedPaletteNotes =
    isAuthenticated && user?.id && paletteState.userId === user.id ? paletteState.notes : [];

  return (
    <div className="min-h-screen bg-canvas text-primary transition-colors duration-200">
      <Navbar onOpenCommandPalette={() => setCommandOpen(true)} />
      <CommandPalette
        isOpen={isAuthenticated && commandOpen}
        onClose={() => setCommandOpen(false)}
        notes={scopedPaletteNotes}
        onNewNote={() => navigate('/dashboard?new=1')}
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

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}
