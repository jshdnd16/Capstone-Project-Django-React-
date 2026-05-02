// src/pages/dashboard/DashboardPage.jsx
// Phase 1 version — simple welcome page.
// Charts and stats will be added in Phase 7.

import { useQuery } from '@tanstack/react-query';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';

export default function DashboardPage() {
    const user = useAuthStore((state) => state.user);

    // This will call the analytics endpoint later
    // For now it shows a simple welcome screen
    const { data: stats } = useQuery({
        queryKey: ['dashboard-stats'],
        queryFn: async () => {
            // Analytics endpoint doesn't exist yet — will return empty for now
            try {
                const res = await api.get('/analytics/dashboard/');
                return res.data;
            } catch {
                return {};
            }
        },
    });

    return (
        <div className="max-w-4xl">
            {/* Welcome banner */}
            <div className="bg-mitra-brown rounded-2xl p-8 text-white mb-6">
                <h2 className="text-2xl font-bold mb-1">
                    Good day, {user?.fullname} 👋
                </h2>
                <p className="text-gray-400 text-sm">
                    Welcome to the Mitra Management System.
                </p>
                <div className="mt-4 flex items-center gap-3">
                    <span className="px-3 py-1 bg-mitra-gold text-mitra-brown rounded-full text-sm font-bold">
                        {user?.role_name}
                    </span>
                    <span className="text-gray-400 text-sm">
                        {user?.department} Department
                    </span>
                </div>
            </div>

            {/* System status */}
            <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
                <h3 className="font-bold text-gray-700 mb-4 flex items-center gap-2">
                    <span className="w-6 h-6 bg-mitra-gold rounded flex items-center justify-center">
                        <svg className="w-3.5 h-3.5 text-mitra-brown" fill="none" viewBox="0 0 24 24"
                            stroke="currentColor" strokeWidth={2.5}>
                            <path d="M5 13l4 4L19 7" />
                        </svg>
                    </span>
                    System Status — Phase 1
                </h3>
                <div className="space-y-3">
                    {[
                        { label: 'Authentication & User Management', done: true },
                        { label: 'Role-based Access Control', done: true },
                        { label: 'Audit Logging', done: true },
                        { label: 'Materials & Inventory', done: false },
                        { label: 'Customer Sales & Orders', done: false },
                        { label: 'Delivery & Live Tracking', done: false },
                        { label: 'Architecture & BOQ', done: false },
                        { label: 'Procurement', done: false },
                        { label: 'Analytics & Forecasting', done: false },
                    ].map((item, i) => (
                        <div key={i} className="flex items-center gap-3 text-sm">
                            <span className={`w-2 h-2 rounded-full flex-shrink-0 ${
                                item.done ? 'bg-green-500' : 'bg-gray-300'
                            }`} />
                            <span className={item.done ? 'text-gray-700' : 'text-gray-400'}>
                                {item.label}
                            </span>
                            {item.done && (
                                <span className="ml-auto text-xs font-semibold text-green-600">
                                    ✓ Complete
                                </span>
                            )}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}