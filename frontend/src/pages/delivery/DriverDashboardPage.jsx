// src/pages/delivery/DriverDashboardPage.jsx

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import { DeliveryStatusBadge } from '../../components/ui/StatusBadge';
import EmptyState from '../../components/ui/EmptyState';

export default function DriverDashboardPage() {
    const user = useAuthStore(s => s.user);
    const qc   = useQueryClient();

    const { data, isLoading, refetch } = useQuery({
        queryKey: ['driver-dashboard'],
        queryFn: () => api.get('/deliveries/driver-dashboard/').then(r => r.data),
        refetchInterval: 60_000,
    });

    const handleStartDelivery = async (deliveryId) => {
        try {
            await api.post(`/deliveries/${deliveryId}/status/`, {
                new_status: 'Out for Delivery',
                notes: 'Started delivery.',
            });
            toast.success('Delivery started.');
            refetch();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to start delivery.');
        }
    };

    const today    = data?.today    || [];
    const upcoming = data?.upcoming || [];
    const stats    = data?.stats    || {};

    if (isLoading) return (
        <div className="flex items-center justify-center py-24">
            <p className="text-gray-400 text-sm">Loading your deliveries...</p>
        </div>
    );

    return (
        <div className="space-y-5 max-w-3xl">

            {/* Welcome */}
            <div className="bg-mitra-brown rounded-2xl p-6 text-white">
                <p className="text-gray-400 text-xs uppercase tracking-wide mb-1">Driver Dashboard</p>
                <h2 className="text-2xl font-bold mb-3">Good day, {user?.fullname?.split(' ')[0]} 🚚</h2>
                <div className="grid grid-cols-4 gap-3">
                    {[
                        { label: 'Scheduled', value: stats.scheduled || 0, color: 'text-blue-400' },
                        { label: 'In Transit', value: stats.out_for_delivery || 0, color: 'text-purple-400' },
                        { label: 'Arrived',    value: stats.arrived  || 0, color: 'text-yellow-400' },
                        { label: 'Done',       value: stats.received || 0, color: 'text-green-400' },
                    ].map(s => (
                        <div key={s.label} className="text-center">
                            <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                            <p className="text-xs text-gray-400">{s.label}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Today's deliveries */}
            <div>
                <h3 className="font-bold text-gray-800 mb-3">
                    Today's Deliveries
                    <span className="ml-2 text-sm font-normal text-gray-400">
                        {format(new Date(), 'MMMM d, yyyy')}
                    </span>
                </h3>
                {today.length === 0 ? (
                    <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                        <EmptyState icon="🌟" title="No deliveries today" description="Enjoy your rest day!" />
                    </div>
                ) : (
                    <div className="space-y-3">
                        {today.map(d => (
                            <div key={d.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                                <div className="flex items-start justify-between mb-3">
                                    <div>
                                        <div className="flex items-center gap-2 mb-1">
                                            <span className="font-mono text-xs font-bold text-gray-500">{d.delivery_number}</span>
                                            <DeliveryStatusBadge status={d.status} />
                                        </div>
                                        <p className="font-bold text-gray-800">{d.end_location}</p>
                                        {d.order_number && (
                                            <p className="text-xs text-gray-400">{d.order_number}</p>
                                        )}
                                    </div>
                                </div>

                                <div className="flex gap-2 pt-3 border-t border-gray-100">
                                    <Link to={`/deliveries/${d.id}`}
                                        className="flex-1 py-2 text-center text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                                        View Details
                                    </Link>

                                    {d.status === 'Scheduled' && (
                                        <button onClick={() => handleStartDelivery(d.id)}
                                            className="flex-1 py-2 text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors">
                                            🚚 Start Delivery
                                        </button>
                                    )}

                                    {d.status === 'Out for Delivery' && (
                                        <Link to={`/deliveries/${d.id}/map`}
                                            className="flex-1 py-2 text-center text-xs font-bold text-white bg-purple-600 hover:bg-purple-700 rounded-lg transition-colors">
                                            📍 Share Location
                                        </Link>
                                    )}

                                    {d.status === 'Arrived' && (
                                        <Link to={`/deliveries/${d.id}`}
                                            className="flex-1 py-2 text-center text-xs font-bold text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors">
                                            ✅ Confirm Received
                                        </Link>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Upcoming */}
            {upcoming.length > 0 && (
                <div>
                    <h3 className="font-bold text-gray-800 mb-3">Upcoming Deliveries</h3>
                    <div className="space-y-2">
                        {upcoming.map(d => (
                            <Link key={d.id} to={`/deliveries/${d.id}`}
                                className="flex items-center justify-between bg-white rounded-xl border border-gray-100 shadow-sm p-4 hover:shadow-md transition-shadow">
                                <div>
                                    <p className="font-semibold text-gray-800 text-sm">{d.end_location}</p>
                                    <p className="text-xs text-gray-400">
                                        {d.schedule_date ? format(new Date(d.schedule_date), 'MMM d, yyyy') : '—'}
                                    </p>
                                </div>
                                <DeliveryStatusBadge status={d.status} />
                            </Link>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}