// src/components/ui/PasswordPair.jsx
// Both password + confirm password toggle together with one button.

import { useState } from 'react';

export function PasswordPair({ password, confirmPassword, onPasswordChange, onConfirmChange, passwordLabel = 'Password', confirmLabel = 'Confirm Password', required = true }) {
    const [show, setShow] = useState(false);

    const match = password && confirmPassword && password === confirmPassword;
    const mismatch = password && confirmPassword && password !== confirmPassword;

    return (
        <div className="space-y-3">
            {/* Toggle button — sits above both fields */}
            <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                    Password Setup
                </p>
                <button
                    type="button"
                    onClick={() => setShow(s => !s)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-mitra-gold hover:text-mitra-gold-dark transition-colors"
                >
                    {show ? (
                        <>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                            </svg>
                            Hide Passwords
                        </>
                    ) : (
                        <>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                            Show Passwords
                        </>
                    )}
                </button>
            </div>

            {/* Password field */}
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    {passwordLabel}{required && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                <input
                    type={show ? 'text' : 'password'}
                    value={password}
                    onChange={e => onPasswordChange(e.target.value)}
                    placeholder="Min. 8 characters"
                    required={required}
                    autoComplete="new-password"
                    className="form-input"
                />
            </div>

            {/* Confirm password field */}
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    {confirmLabel}{required && <span className="text-red-500 ml-0.5">*</span>}
                </label>
                <input
                    type={show ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={e => onConfirmChange(e.target.value)}
                    placeholder="Repeat password"
                    required={required}
                    autoComplete="new-password"
                    className="form-input"
                />
            </div>

            {/* Match indicator */}
            {(match || mismatch) && (
                <p className={`text-xs font-semibold flex items-center gap-1.5 ${match ? 'text-green-600' : 'text-red-500'}`}>
                    {match ? (
                        <>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M5 13l4 4L19 7" />
                            </svg>
                            Passwords match
                        </>
                    ) : (
                        <>
                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M6 18L18 6M6 6l12 12" />
                            </svg>
                            Passwords do not match
                        </>
                    )}
                </p>
            )}
        </div>
    );
}