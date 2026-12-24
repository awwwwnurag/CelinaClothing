import React from 'react';
import ReactDOM from 'react-dom/client';
import axios from 'axios';
import { GoogleOAuthProvider } from '@react-oauth/google';
import App from './App.jsx';
import './index.css';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';
const API_URL = (import.meta.env.VITE_API_URL || '').trim().replace(/\/$/, '');

// Route all relative /api requests to the deployed Render backend in production
if (API_URL) {
  axios.defaults.baseURL = API_URL;
}
axios.defaults.withCredentials = true;

// Attach JWT Bearer token to our own API calls (works even when Safari blocks 3rd-party cookies)
axios.interceptors.request.use((config) => {
  const url = String(config.url || '');
  const isOwnApi =
    url.startsWith('/api') ||
    (API_URL && url.startsWith(API_URL));

  if (isOwnApi && !config.headers?.Authorization) {
    try {
      const stored = localStorage.getItem('evara_user_info');
      const user = stored ? JSON.parse(stored) : null;
      if (user?.token) {
        config.headers = config.headers || {};
        config.headers.Authorization = `Bearer ${user.token}`;
      }
    } catch (_) {
      // Ignore malformed localStorage
    }
  }
  return config;
});

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
      <App />
    </GoogleOAuthProvider>
  </React.StrictMode>
);
