// src/components/ui/ConfirmDialog.jsx
// Centered popup dialog for confirmations.
// No blur effect — clean solid overlay.

import { useEffect } from 'react';

export default function ConfirmDialog({
    isOpen,
    onClose,
    onConfirm,
    title,
    message,
    confirmLabel = 'Confirm',
    confirmColor = 'red', // 'red' | 'gold' | 'blue'
    icon,
    loading = false,
    children,  // optional extra content (e.g. password input)
}) {
    useEffect(() => {
        const handle = (e) => { if (e.key === 'Escape') onClose(); };
        if (isOpen) document.addEventListener('keydown', handle);
        return () => document.removeEventListener('keydown', handle);
    }, [isOpen, onClose]);

    useEffect(() => {
        if (isOpen) document.body.style.overflow = 'hidden';
        else document.body.style.overflow = '';
        return () => { document.body.style.overflow = ''; };
    }, [isOpen]);

    if (!isOpen) return null;

    const btnColors = {
        red:  'bg-red-600 hover:bg-red-700 text-white',
        gold: 'bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown',
        blue: 'bg-blue-600 hover:bg-blue-700 text-white',
    };

    const iconDefaults = {
        red:  { bg: 'bg-red-100', text: 'text-red-600', path: 'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z' },
        gold: { bg: 'bg-yellow-100', text: 'text-yellow-600', path: 'M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
        blue: { bg: 'bg-blue-100', text: 'text-blue-600', path: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
    };

    const ic = iconDefaults[confirmColor] || iconDefaults.red;

    return (
        /* Solid dark overlay — no blur */
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden">

                {/* Icon + Title */}
                <div className="px-6 pt-6 pb-4 text-center">
                    {icon || (
                        <div className={`w-14 h-14 ${ic.bg} rounded-full flex items-center justify-center mx-auto mb-4`}>
                            <svg className={`w-7 h-7 ${ic.text}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d={ic.path} />
                            </svg>
                        </div>
                    )}
                    <h3 className="text-lg font-bold text-gray-800 mb-2">{title}</h3>
                    {message && (
                        <p className="text-sm text-gray-500 leading-relaxed">{message}</p>
                    )}
                </div>

                {/* Optional extra content (password input, etc.) */}
                {children && (
                    <div className="px-6 pb-4">{children}</div>
                )}

                {/* Action buttons */}
                <div className="px-6 pb-6 flex gap-3">
                    <button
                        onClick={onClose}
                        disabled={loading}
                        className="flex-1 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl transition-colors disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={onConfirm}
                        disabled={loading}
                        className={`flex-1 py-2.5 font-bold text-sm rounded-xl transition-colors disabled:opacity-50 ${btnColors[confirmColor]}`}
                    >
                        {loading ? (
                            <span className="flex items-center justify-center gap-2">
                                <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24">
                                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                                </svg>
                                Processing...
                            </span>
                        ) : confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}