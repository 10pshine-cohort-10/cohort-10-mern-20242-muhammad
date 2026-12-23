import axios from 'axios';

/**
 * Resolve API base URL safely across Vite and test environments.
 * @returns {string}
 */
const getBaseUrl = () => {
  if (typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_URL) {
    return import.meta.env.VITE_API_URL;
  }
  return 'http://localhost:5000/api';
};

const api = axios.create({
  baseURL: getBaseUrl(),
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Response interceptor: on 401 (excluding startup /auth/me probe), redirect to /login
api.interceptors.response.use(
  (response) => response,
  /**
   * @param {unknown} error
   * @returns {Promise<never>}
   */
  (error) => {
    if (axios.isAxiosError(error)) {
      const requestUrl = error.config?.url || '';
      const isAuthProbe = requestUrl.endsWith('/auth/me');
      if (
        !isAuthProbe &&
        error.response?.status === 401 &&
        typeof window !== 'undefined' &&
        window.location.pathname !== '/login' &&
        window.location.pathname !== '/register'
      ) {
        window.location.href = '/login';
      }
    }
    const fallbackMessage =
      error && typeof error === 'object' && 'message' in error && typeof error.message === 'string'
        ? error.message
        : 'Request failed';
    return Promise.reject(error instanceof Error ? error : new Error(fallbackMessage));
  }
);

export default api;
