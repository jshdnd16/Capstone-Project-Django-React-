// src/store/authStore.js
// Global authentication state using Zustand.
// Any component can read user info without prop drilling.

import { create } from 'zustand';

const useAuthStore = create((set, get) => ({
    user: null,

    // Called after successful login
    login: (userData, accessToken, refreshToken) => {
        localStorage.setItem('access_token', accessToken);
        localStorage.setItem('refresh_token', refreshToken);
        set({ user: userData });
    },

    // Called on logout
    logout: () => {
        localStorage.removeItem('access_token');
        localStorage.removeItem('refresh_token');
        set({ user: null });
    },

    // Load user from a fresh API call (on page refresh)
    setUser: (userData) => set({ user: userData }),

    // Checks if user is currently logged in
    isAuthenticated: () => {
        return !!get().user && !!localStorage.getItem('access_token');
    },

    // Check if user has a specific role
    isRole: (...roles) => {
        const user = get().user;
        if (!user) return false;
        if (user.is_superuser) return true;
        return roles.includes(user.role_name);
    },

    // Check a specific permission key
    hasPermission: (permKey) => {
        const user = get().user;
        if (!user) return false;
        if (user.is_superuser) return true;
        return user.role_permissions?.[permKey] === true;
    },
}));

export default useAuthStore;