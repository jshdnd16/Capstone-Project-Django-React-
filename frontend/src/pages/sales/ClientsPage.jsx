// src/pages/sales/ClientsPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

const TYPE_COLORS = {
    'Hardware Store': 'blue',
    'Walk-in': 'gray',
    'Contractor': 'purple',
};

const ZONES = ['North Quezon', 'Central Quezon', 'South Quezon', 'Lucena City', 'Pick-up'];
const TYPES = ['Hardware Store', 'Walk-in', 'Contractor'];

// ── Client Form ───────────────────────────────────────────

function ClientForm({ client, onClose, onSuccess }) {
    const isEdit = !!client;
    const [form, setForm] = useState({
        client_name: client?.client_name || '',
        contact_person: client?.contact_person || '',
        phone: client?.phone || '',
        address: client?.address || '',
        client_type: client?.client_type || 'Hardware Store',
        delivery_zone: client?.delivery_zone || 'Pick-up',
        notes: client?.notes || '',
        is_active: client?.is_active ?? true,
    });
    const [loading, setLoading] = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/clients/${client.id}/`, form);
                toast.success(`${form.client_name} updated.`);
            } else {
                await api.post('/clients/', form);
                toast.success(`${form.client_name} added.`);
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) => {
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`);
                });
            } else {
                toast.error('Failed to save client.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Client / Store Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.client_name}
                        onChange={e => set('client_name', e.target.value)} required
                        placeholder="e.g. Buildrite Hardware Tiaong" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Contact Person</label>
                    <input className="form-input" value={form.contact_person}
                        onChange={e => set('contact_person', e.target.value)}
                        placeholder="Owner or manager" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Phone <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.phone}
                        onChange={e => set('phone', e.target.value)} required
                        placeholder="09XX-XXX-XXXX" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Client Type</label>
                    <select className="form-input" value={form.client_type}
                        onChange={e => set('client_type', e.target.value)}>
                        {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Delivery Zone</label>
                    <select className="form-input" value={form.delivery_zone}
                        onChange={e => set('delivery_zone', e.target.value)}>
                        {ZONES.map(z => <option key={z} value={z}>{z}</option>)}
                    </select>
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Address</label>
                    <textarea className="form-input" rows={2} value={form.address}
                        onChange={e => set('address', e.target.value)}
                        placeholder="Store / delivery address" />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
                    <textarea className="form-input" rows={2} value={form.notes}
                        onChange={e => set('notes', e.target.value)}
                        placeholder="Credit terms, special instructions..." />
                </div>
                {isEdit && (
                    <div className="sm:col-span-2 flex items-center gap-3">
                        <input type="checkbox" id="is_active" checked={form.is_active}
                            onChange={e => set('is_active', e.target.checked)}
                            className="w-4 h-4 rounded border-gray-300 text-mitra-gold" />
                        <label htmlFor="is_active" className="text-sm font-semibold text-gray-700 cursor-pointer">
                            Active client
                        </label>
                    </div>
                )}
            </div>
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Client')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Main Component ────────────────────────────────────────

export default function ClientsPage() {
    const isRole = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Sales');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [zoneFilter, setZoneFilter] = useState('');
    const [activeFilter, setActiveFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [selectedClient, setSelectedClient] = useState(null);
    const [deletingClient, setDeletingClient] = useState(null);

    const { data: clientsData, isLoading } = useQuery({
        queryKey: ['clients', search, typeFilter, zoneFilter, activeFilter],
        queryFn: () => api.get('/clients/', {
            params: {
                search: search || undefined,
                type: typeFilter || undefined,
                zone: zoneFilter || undefined,
                active: activeFilter === 'inactive' ? 'false'
                    : activeFilter === 'active' ? 'true' : 'all',
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const clients = clientsData || [];

    const handleToggle = async (client) => {
        try {
            const res = await api.post(`/clients/${client.id}/toggle/`);
            qc.invalidateQueries(['clients']);
            toast.success(`${client.client_name} ${res.data.state}.`);
        } catch { toast.error('Failed to update status.'); }
    };

    const handleDelete = async () => {
        try {
            await api.delete(`/clients/${deletingClient.id}/`);
            qc.invalidateQueries(['clients']);
            toast.success(`${deletingClient.client_name} deleted.`);
            setDeletingClient(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete client.');
        }
    };

    const openCreate = () => { setSelectedClient(null); setModal('form'); };
    const openEdit = (c) => { setSelectedClient(c); setModal('form'); };
    const closeModal = () => { setModal(null); setSelectedClient(null); };

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Client Directory</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {isLoading ? '...' : `${clients.length} client${clients.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                {canEdit && (
                    <button onClick={openCreate}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Client
                    </button>
                )}
            </div>

            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search name, contact, phone..."
                filters={[
                    {
                        value: typeFilter, onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: TYPES.map(t => ({ value: t, label: t })),
                    },
                    {
                        value: zoneFilter, onChange: setZoneFilter,
                        placeholder: 'All Zones',
                        options: ZONES.map(z => ({ value: z, label: z })),
                    },
                    {
                        value: activeFilter, onChange: setActiveFilter,
                        placeholder: 'All Status',
                        options: [
                            { value: 'active', label: 'Active' },
                            { value: 'inactive', label: 'Inactive' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setTypeFilter(''); setZoneFilter(''); setActiveFilter(''); }}
            />

            {/* Table */}
            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading clients...</p>
                </div>
            ) : clients.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="👥" title="No clients found"
                        description="Add your first client to get started."
                        action={canEdit && (
                            <button onClick={openCreate}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Add First Client
                            </button>
                        )}
                    />
                </div>
            ) : (
                <>
                    {/* Desktop */}
                    <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    {['Client', 'Contact', 'Type', 'Zone', 'Orders', 'Actions'].map(h => (
                                        <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {clients.map(c => (
                                    <tr key={c.id} className={`hover:bg-gray-50 transition-colors ${!c.is_active ? 'opacity-60' : ''}`}>
                                        <td className="px-5 py-3.5">
                                            <p className="font-semibold text-gray-800">{c.client_name}</p>
                                            <p className="text-xs text-gray-400 truncate max-w-xs">{c.address || '—'}</p>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <p className="text-sm text-gray-700">{c.contact_person || '—'}</p>
                                            <p className="text-xs text-gray-400 font-mono">{c.phone}</p>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <Badge color={TYPE_COLORS[c.client_type] || 'gray'}>{c.client_type}</Badge>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-500">{c.delivery_zone}</td>
                                        <td className="px-5 py-3.5">
                                            <Link to={`/orders?search=${encodeURIComponent(c.client_name)}`}
                                                className="inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 transition-colors">
                                                {c.total_orders} order{c.total_orders !== 1 ? 's' : ''}
                                            </Link>
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <Link to={`/orders/create?client=${c.id}`}
                                                    className="text-xs text-green-600 hover:text-green-800 font-medium">
                                                    New Order
                                                </Link>
                                                <span className="text-gray-200">|</span>
                                                {canEdit && (
                                                    <>
                                                        <button onClick={() => openEdit(c)}
                                                            className="text-xs text-blue-600 hover:text-blue-800 font-medium">Edit</button>
                                                        <span className="text-gray-200">|</span>
                                                        <button onClick={() => handleToggle(c)}
                                                            className={`text-xs font-medium ${c.is_active ? 'text-yellow-600 hover:text-yellow-800' : 'text-green-600 hover:text-green-800'}`}>
                                                            {c.is_active ? 'Deactivate' : 'Activate'}
                                                        </button>
                                                        {!c.total_orders && (
                                                            <>
                                                                <span className="text-gray-200">|</span>
                                                                <button onClick={() => setDeletingClient(c)}
                                                                    className="text-xs text-red-500 hover:text-red-700 font-medium">Delete</button>
                                                            </>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="md:hidden space-y-3">
                        {clients.map(c => (
                            <div key={c.id} className={`bg-white rounded-xl border border-gray-100 shadow-sm p-4 ${!c.is_active ? 'opacity-60' : ''}`}>
                                <div className="flex items-start justify-between mb-2">
                                    <div>
                                        <p className="font-bold text-gray-800">{c.client_name}</p>
                                        <p className="text-xs text-gray-500 font-mono">{c.phone}</p>
                                    </div>
                                    <Badge color={TYPE_COLORS[c.client_type] || 'gray'}>{c.client_type}</Badge>
                                </div>
                                <div className="flex items-center gap-3 text-xs text-gray-500 mb-3">
                                    <span>📍 {c.delivery_zone}</span>
                                    <span>📋 {c.total_orders} orders</span>
                                </div>
                                <div className="flex gap-2 pt-2 border-t border-gray-100">
                                    <Link to={`/orders/create?client=${c.id}`}
                                        className="flex-1 py-1.5 text-center text-xs font-semibold text-green-600 bg-green-50 rounded-lg">
                                        New Order
                                    </Link>
                                    {canEdit && (
                                        <>
                                            <button onClick={() => openEdit(c)}
                                                className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg">Edit</button>
                                            <button onClick={() => handleToggle(c)}
                                                className={`flex-1 py-1.5 text-xs font-semibold rounded-lg ${c.is_active ? 'text-yellow-600 bg-yellow-50' : 'text-green-600 bg-green-50'}`}>
                                                {c.is_active ? 'Deactivate' : 'Activate'}
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* Form Modal */}
            <Modal isOpen={modal === 'form'} onClose={closeModal}
                title={selectedClient ? `Edit: ${selectedClient.client_name}` : 'Add Client'}
                size="lg">
                <ClientForm client={selectedClient} onClose={closeModal}
                    onSuccess={() => { qc.invalidateQueries(['clients']); closeModal(); }} />
            </Modal>

            {/* Delete dialog */}
            <ConfirmDialog
                isOpen={!!deletingClient}
                onClose={() => setDeletingClient(null)}
                onConfirm={handleDelete}
                title="Delete Client?"
                message={`"${deletingClient?.client_name}" will be permanently deleted. This only works if they have no orders.`}
                confirmLabel="Delete"
                confirmColor="red"
            />
        </div>
    );
}