// src/api/axios.js
// Base configuration for ALL API calls.
// Automatically attaches the JWT token to every request.
// Automatically refreshes expired tokens.

import axios from 'axios';

const api = axios.create({
    baseURL: 'http://localhost:8000/api',
    headers: {
        'Content-Type': 'application/json',
    },
});

// ── REQUEST INTERCEPTOR ──────────────────────────────
// Before every request, attach the auth token from localStorage
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem('access_token');
        if (token) {
            config.headers.Authorization = `Bearer ${token}`;
        }
        return config;
    },
    (error) => Promise.reject(error)
);

// ── RESPONSE INTERCEPTOR ─────────────────────────────
// If we get 401 (token expired), try to get a new token
// using the refresh token, then retry the original request
api.interceptors.response.use(
    (response) => response,
    async (error) => {
        const original = error.config;

        if (error.response?.status === 401 && !original._retry) {
            original._retry = true;

            try {
                const refresh = localStorage.getItem('refresh_token');
                if (!refresh) throw new Error('No refresh token');

                const response = await axios.post(
                    'http://localhost:8000/api/auth/token/refresh/',
                    { refresh }
                );

                const newAccess = response.data.access;
                localStorage.setItem('access_token', newAccess);
                original.headers.Authorization = `Bearer ${newAccess}`;

                return api(original); // Retry the failed request
            } catch {
                // Refresh failed — clear everything and redirect to login
                localStorage.removeItem('access_token');
                localStorage.removeItem('refresh_token');
                window.location.href = '/login';
            }
        }

        return Promise.reject(error);
    }
);

export default api;