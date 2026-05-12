// src/pages/auth/LoginPage.jsx

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';

export default function LoginPage() {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();
    const login = useAuthStore((state) => state.login);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!username.trim() || !password) {
            toast.error('Please enter both username and password.');
            return;
        }

        setLoading(true);
        try {
            const response = await api.post('/auth/login/', {
                username: username.trim().toLowerCase(),
                password,
            });

            const { access, refresh, user } = response.data;
            login(user, access, refresh);

            toast.success(`Welcome back, ${user.fullname}!`);
            navigate('/dashboard');
        } catch (error) {
            const msg =
                error.response?.data?.non_field_errors?.[0] ||
                error.response?.data?.detail ||
                'Login failed. Please check your credentials.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="min-h-screen bg-mitra-brown flex items-center justify-center p-4">

            {/* Subtle background circles */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-0 left-0 w-96 h-96 bg-mitra-gold opacity-5 rounded-full -translate-x-1/2 -translate-y-1/2" />
                <div className="absolute bottom-0 right-0 w-96 h-96 bg-mitra-gold opacity-5 rounded-full translate-x-1/2 translate-y-1/2" />
            </div>

            {/* Login Card */}
            <div className="relative w-full max-w-sm bg-white rounded-2xl shadow-2xl overflow-hidden">

                {/* Gold header */}
                <div className="bg-mitra-gold px-8 py-8 text-center">
                    <div className="w-16 h-16 bg-mitra-brown rounded-full mx-auto mb-3 flex items-center justify-center">
                        <span className="text-mitra-gold font-bold text-2xl">M</span>
                    </div>
                    <h1 className="font-bold text-mitra-brown text-xl leading-tight">MITRA</h1>
                    <p className="text-mitra-brown text-xs opacity-70 mt-0.5">
                        Planners and Builders Corporation
                    </p>
                </div>

                {/* Form */}
                <div className="px-8 py-7">
                    <h2 className="text-sm font-semibold text-gray-700 text-center mb-6">
                        Sign in to your account
                    </h2>

                    <form onSubmit={handleSubmit} className="space-y-4">

                        {/* Username */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Username
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-mitra-gold focus:border-transparent transition-all"
                                placeholder="Enter your username"
                                autoFocus
                                required
                            />
                        </div>

                        {/* Password */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Password
                            </label>
                            <div className="relative">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="w-full border border-gray-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-mitra-gold focus:border-transparent transition-all pr-10"
                                    placeholder="Enter your password"
                                    required
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                                >
                                    {showPassword ? 'Hide' : 'Show'}
                                </button>
                            </div>
                        </div>

                        {/* Submit button */}
                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold py-3 rounded-lg transition-colors duration-200 text-sm uppercase tracking-wide disabled:opacity-60 disabled:cursor-not-allowed mt-2"
                        >
                            {loading ? (
                                <span className="flex items-center justify-center gap-2">
                                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                                        <circle className="opacity-25" cx="12" cy="12" r="10"
                                            stroke="currentColor" strokeWidth="4" fill="none" />
                                        <path className="opacity-75" fill="currentColor"
                                            d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                    </svg>
                                    Signing in...
                                </span>
                            ) : (
                                'Sign In'
                            )}
                        </button>
                    </form>

                    <p className="text-xs text-center text-gray-400 mt-5">
                        Don't have an account? Contact your system administrator.
                    </p>
                </div>

                {/* Footer */}
                <div className="bg-gray-50 px-8 py-3 text-center border-t border-gray-100">
                    <p className="text-xs text-gray-400">
                        Crafting Dreams, Building Reality — Quezon Province
                    </p>
                </div>
            </div>
        </div>
    );
}