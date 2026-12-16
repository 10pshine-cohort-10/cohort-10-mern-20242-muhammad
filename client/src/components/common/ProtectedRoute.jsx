import React from 'react';
import PropTypes from 'prop-types';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import Spinner from './Spinner';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading, authError, retryAuth } = useAuth();

  if (loading) {
    return (
      <div className="flex justify-center items-center h-screen bg-canvas" data-testid="auth-loading">
        <Spinner size="lg" />
      </div>
    );
  }

  if (authError) {
    return (
      <div role="alert" className="flex min-h-screen flex-col items-center justify-center gap-3 bg-canvas p-6 text-center">
        <p>{authError}</p>
        <button type="button" onClick={retryAuth}>Retry</button>
      </div>
    );
  }

  return isAuthenticated ? children : <Navigate to="/login" replace />;
};

ProtectedRoute.propTypes = {
  children: PropTypes.node,
};

export default ProtectedRoute;
