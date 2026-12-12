import axios from 'axios';
import toast from 'react-hot-toast';

const API_URL = import.meta.env.VITE_API_URL || (import.meta.env.DEV ? 'http://localhost:5001' : window.location.origin);

const api = axios.create({
  baseURL: API_URL,
  withCredentials: true,
  timeout: 15000,
});

// ─── TOAST DEDUPLICATION ──────────────────────────────────────────────────────
// Prevents multiple simultaneous failing requests from triggering multiple toasts
let _networkToastShown = false;
let _serverToastShown = false;

const showOnce = (key, message, resetMs = 5000) => {
  if (key === 'network') {
    if (_networkToastShown) return;
    _networkToastShown = true;
    toast.error(message, { id: 'network-error' });
    setTimeout(() => { _networkToastShown = false; }, resetMs);
  } else if (key === 'server') {
    if (_serverToastShown) return;
    _serverToastShown = true;
    toast.error(message, { id: 'server-error' });
    setTimeout(() => { _serverToastShown = false; }, resetMs);
  }
};

// Request interceptor — attach token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) config.headers.Authorization = `Bearer ${token}`;
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor — handle global errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error) || error.code === 'ERR_CANCELED') {
      return Promise.reject(error);
    }

    const status = error.response?.status;

    if (status === 401) {
      localStorage.removeItem('token');
      // Redirect happens via UserContext
    } else if (status === 500) {
      showOnce('server', 'Server error. Please try again later.');
    } else if (status === 429) {
      toast.error('Too many requests. Please slow down.', { id: 'rate-limit' });
    } else if (!error.response) {
      // Only show one network error popup — suppress the storm of startup errors
      showOnce('network', 'Cannot connect to server. Please check your connection.');
    }

    return Promise.reject(error);
  }
);

export { API_URL };
export default api;
