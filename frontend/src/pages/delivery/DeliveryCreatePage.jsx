// src/pages/delivery/DeliveryCreatePage.jsx

import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import api from '../../api/axios';

export default function DeliveryCreatePage() {
    const navigate  = useNavigate();
    const [params]  = useSearchParams();
    const preOrderId = params.get('order');

    const [form, setForm] = useState({
        delivery_type:          'Sales Order',
        order:                  preOrderId || '',
        material_request:       '',
        driver:                 '',
        driver_name:            '',
        delivery_team:          'Mitra',
        vehicle_plate:          '',
        schedule_date:          new Date().toISOString().split('T')[0],
        start_location:         'Mitra Warehouse, Quezon Province',
        end_location:           '',
        route_notes:            '',
        destination_latitude:   '',
        destination_longitude:  '',
        notes:                  '',
    });
    const [loading, setLoading] = useState(false);
    const setF = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const { data: driversData } = useQuery({
        queryKey: ['drivers'],
        queryFn: () => api.get('/auth/users/?department=Logistics').then(r =>
            (r.data?.results || r.data || []).filter(u => u.role_name === 'Driver')
        ),
    });

    const { data: ordersData } = useQuery({
        queryKey: ['orders-preparing'],
        queryFn: () => api.get('/orders/?status=Preparing').then(r => {
            const all = r.data?.results || r.data || [];
            return Array.isArray(all) ? all : [];
        }),
        enabled: form.delivery_type === 'Sales Order',
    });

    const { data: requestsData } = useQuery({
        queryKey: ['material-requests-approved'],
        queryFn: () => api.get('/material-requests/?status=Issued').then(r => r.data?.results || r.data || []),
        enabled: form.delivery_type === 'Architecture Request',
    });

    const drivers  = driversData  || [];
    const orders   = ordersData   || [];
    const requests = requestsData || [];

    // Auto-fill end_location from order's client address
    const handleOrderChange = (orderId) => {
        setF('order', orderId);
        const order = orders.find(o => o.id === Number(orderId));
        if (order?.client_address) setF('end_location', order.client_address);
    };

    // Auto-fill driver_name from driver FK
    const handleDriverChange = (driverId) => {
        setF('driver', driverId);
        const driver = drivers.find(d => d.id === Number(driverId));
        if (driver) setF('driver_name', driver.fullname);
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            const payload = {
                ...form,
                order:              form.order            ? Number(form.order)             : null,
                material_request:   form.material_request ? Number(form.material_request)  : null,
                driver:             form.driver           ? Number(form.driver)            : null,
                destination_latitude:  form.destination_latitude  || null,
                destination_longitude: form.destination_longitude || null,
            };
            const res = await api.post('/deliveries/create/', payload);
            toast.success(`${res.data.delivery_number} scheduled.`);
            navigate(`/deliveries/${res.data.id}`);
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.values(errors).flat().forEach(m => toast.error(String(m)));
            } else {
                toast.error('Failed to schedule delivery.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="max-w-3xl space-y-5">
            <div className="flex items-center gap-2 text-xs text-gray-400">
                <Link to="/deliveries" className="hover:text-mitra-gold">Deliveries</Link>
                <span>›</span>
                <span className="text-gray-600">Schedule Delivery</span>
            </div>

            <h2 className="text-xl font-bold text-gray-800">Schedule New Delivery</h2>

            <form onSubmit={handleSubmit} className="space-y-5">

                {/* Type + Source */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Delivery Source</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Delivery Type</label>
                            <div className="flex gap-3">
                                {['Sales Order', 'Architecture Request', 'General'].map(t => (
                                    <label key={t} className={`flex items-center gap-2 px-3 py-2 rounded-lg border cursor-pointer transition-colors ${
                                        form.delivery_type === t
                                            ? 'bg-mitra-gold border-mitra-gold text-mitra-brown font-semibold'
                                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                    }`}>
                                        <input type="radio" className="sr-only" value={t}
                                            checked={form.delivery_type === t}
                                            onChange={() => setF('delivery_type', t)} />
                                        <span className="text-xs font-semibold">{t}</span>
                                    </label>
                                ))}
                            </div>
                        </div>

                        {form.delivery_type === 'Sales Order' && (
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                    Linked Order <span className="text-red-500">*</span>
                                </label>
                                <select className="form-input" value={form.order}
                                    onChange={e => handleOrderChange(e.target.value)} required>
                                    <option value="">— Select Order (Preparing status) —</option>
                                    {orders.map(o => (
                                        <option key={o.id} value={o.id}>
                                            Order #{o.id} — {o.client_name} · ₱{Number(o.total_amount).toLocaleString('en-PH', { maximumFractionDigits: 0 })}
                                        </option>
                                    ))}
                                </select>
                                {orders.length === 0 && (
                                    <p className="text-xs text-orange-500 mt-1">No orders in "Preparing" status. Advance an order to Preparing first.</p>
                                )}
                            </div>
                        )}

                        {form.delivery_type === 'Architecture Request' && (
                            <div className="sm:col-span-2">
                                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                    Linked Request <span className="text-red-500">*</span>
                                </label>
                                <select className="form-input" value={form.material_request}
                                    onChange={e => setF('material_request', e.target.value)} required>
                                    <option value="">— Select Issued Material Request —</option>
                                    {requests.map(r => (
                                        <option key={r.id} value={r.id}>
                                            Request #{r.id} — {r.project_name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        )}
                    </div>
                </div>

                {/* Driver & Vehicle */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Driver & Vehicle</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Driver Account
                            </label>
                            <select className="form-input" value={form.driver}
                                onChange={e => handleDriverChange(e.target.value)}>
                                <option value="">— Select Driver —</option>
                                {drivers.map(d => (
                                    <option key={d.id} value={d.id}>{d.fullname}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Driver Name <span className="text-red-500">*</span>
                            </label>
                            <input className="form-input" value={form.driver_name}
                                onChange={e => setF('driver_name', e.target.value)}
                                required placeholder="Full name of driver" />
                            <p className="text-xs text-gray-400 mt-1">Auto-fills from account, or enter manually for external drivers.</p>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Delivery Team</label>
                            <select className="form-input" value={form.delivery_team}
                                onChange={e => setF('delivery_team', e.target.value)}>
                                <option value="Mitra">Mitra Team</option>
                                <option value="Manufacturer">Manufacturer Delivery</option>
                                <option value="Third-party">Third-party Courier</option>
                            </select>
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Vehicle Plate</label>
                            <input className="form-input" value={form.vehicle_plate}
                                onChange={e => setF('vehicle_plate', e.target.value)}
                                placeholder="e.g. ABC 1234" />
                        </div>
                    </div>
                </div>

                {/* Schedule & Route */}
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5 space-y-4">
                    <h3 className="font-bold text-gray-700 text-sm uppercase tracking-wide">Schedule & Route</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Schedule Date <span className="text-red-500">*</span>
                            </label>
                            <input type="date" className="form-input" value={form.schedule_date}
                                onChange={e => setF('schedule_date', e.target.value)} required />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Start Location</label>
                            <input className="form-input" value={form.start_location}
                                onChange={e => setF('start_location', e.target.value)} />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Destination Address <span className="text-red-500">*</span>
                            </label>
                            <input className="form-input" value={form.end_location}
                                onChange={e => setF('end_location', e.target.value)}
                                required placeholder="Full delivery address" />
                        </div>

                        {/* GPS coordinates for map tracking */}
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                                Destination Latitude
                                <span className="ml-1 text-gray-400 font-normal normal-case">(for GPS tracking)</span>
                            </label>
                            <input type="number" step="any" className="form-input" value={form.destination_latitude}
                                onChange={e => setF('destination_latitude', e.target.value)}
                                placeholder="e.g. 13.9756" />
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Destination Longitude</label>
                            <input type="number" step="any" className="form-input" value={form.destination_longitude}
                                onChange={e => setF('destination_longitude', e.target.value)}
                                placeholder="e.g. 121.5604" />
                        </div>

                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Route Notes</label>
                            <textarea className="form-input" rows={2} value={form.route_notes}
                                onChange={e => setF('route_notes', e.target.value)}
                                placeholder="Directions, landmarks, gate instructions..." />
                        </div>
                        <div className="sm:col-span-2">
                            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
                            <textarea className="form-input" rows={2} value={form.notes}
                                onChange={e => setF('notes', e.target.value)}
                                placeholder="Special delivery instructions..." />
                        </div>
                    </div>
                </div>

                <div className="flex gap-3">
                    <button type="submit" disabled={loading}
                        className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-xl disabled:opacity-50">
                        {loading ? 'Scheduling...' : '🚚 Schedule Delivery'}
                    </button>
                    <Link to="/deliveries"
                        className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-xl">
                        Cancel
                    </Link>
                </div>
            </form>
        </div>
    );
}