// src/pages/materials/SuppliersPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import Badge from '../../components/ui/Badge';
import FilterBar from '../../components/ui/FilterBar';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

const TYPE_COLORS = { Manufacturer: 'purple', External: 'blue' };

function SupplierForm({ supplier, onClose, onSuccess }) {
    const isEdit = !!supplier;
    const [form, setForm] = useState({
        company_name: supplier?.company_name || '',
        contact_person: supplier?.contact_person || '',
        phone: supplier?.phone || '',
        email: supplier?.email || '',
        address: supplier?.address || '',
        supplier_type: supplier?.supplier_type || 'External',
        status: supplier?.status || 'Active',
        is_primary: supplier?.is_primary ?? false,
    });
    const [loading, setLoading] = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/suppliers/${supplier.id}/`, form);
                toast.success('Supplier updated.');
            } else {
                await api.post('/suppliers/', form);
                toast.success('Supplier added.');
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to save supplier.');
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
                        Company Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.company_name}
                        onChange={e => set('company_name', e.target.value)} required />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Contact Person</label>
                    <input className="form-input" value={form.contact_person}
                        onChange={e => set('contact_person', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Phone</label>
                    <input className="form-input" value={form.phone}
                        onChange={e => set('phone', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Email</label>
                    <input type="email" className="form-input" value={form.email}
                        onChange={e => set('email', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Supplier Type</label>
                    <select className="form-input" value={form.supplier_type}
                        onChange={e => set('supplier_type', e.target.value)}>
                        <option value="Manufacturer">Manufacturer</option>
                        <option value="External">External</option>
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Status</label>
                    <select className="form-input" value={form.status} onChange={e => set('status', e.target.value)}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Address</label>
                    <textarea className="form-input" rows={2} value={form.address}
                        onChange={e => set('address', e.target.value)} />
                </div>
                <div className="sm:col-span-2 flex items-center gap-3">
                    <input type="checkbox" id="is_primary" checked={form.is_primary}
                        onChange={e => set('is_primary', e.target.checked)}
                        className="w-4 h-4 rounded border-gray-300 text-mitra-gold" />
                    <label htmlFor="is_primary" className="text-sm text-gray-700 cursor-pointer">
                        <span className="font-semibold">Primary Supplier</span>
                        <span className="text-xs text-gray-400 block">Mark as primary/main manufacturer (e.g. Magna Prime)</span>
                    </label>
                </div>
            </div>
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Supplier')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">Cancel</button>
            </div>
        </form>
    );
}

export default function SuppliersPage() {
    const isRole = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [search, setSearch] = useState('');
    const [typeFilter, setTypeFilter] = useState('');
    const [modal, setModal] = useState(null);
    const [selected, setSelected] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['suppliers', search, typeFilter],
        queryFn: () => api.get('/suppliers/', {
            params: { search: search || undefined, type: typeFilter || undefined, status: 'all' }
        }).then(r => r.data?.results || r.data || []),
    });
    const suppliers = data || [];

    const handleSuccess = () => {
        qc.invalidateQueries(['suppliers']);
        setModal(null);
    };

    const handleDelete = async () => {
        if (!deleting) return;
        setDeleteLoading(true);
        try {
            await api.delete(`/suppliers/${deleting.id}/`);
            toast.success(`"${deleting.company_name}" deleted successfully`);
            qc.invalidateQueries(['suppliers']);
            setDeleting(null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete supplier');
        } finally {
            setDeleteLoading(false);
        }
    };

    return (
        <div className="space-y-5">
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                        <Link to="/materials" className="hover:text-mitra-gold">Materials</Link>
                        <span>›</span>
                        <span className="text-gray-600">Suppliers</span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800">Supplier Directory</h2>
                    <p className="text-sm text-gray-500 mt-0.5">{suppliers.length} supplier{suppliers.length !== 1 ? 's' : ''}</p>
                </div>
                {canEdit && (
                    <button onClick={() => { setSelected(null); setModal('form'); }}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Supplier
                    </button>
                )}
            </div>

            <FilterBar
                search={search} onSearchChange={setSearch}
                searchPlaceholder="Search company or contact..."
                filters={[{
                    value: typeFilter, onChange: setTypeFilter,
                    placeholder: 'All Types',
                    options: [{ value: 'Manufacturer', label: 'Manufacturer' }, { value: 'External', label: 'External' }],
                }]}
                onClear={() => { setSearch(''); setTypeFilter(''); }}
            />

            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading suppliers...</p>
                </div>
            ) : suppliers.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="🏢" title="No suppliers found" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                {['Company', 'Contact', 'Phone', 'Type', 'Status', ...(canEdit ? ['Actions'] : [])].map(h => (
                                    <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">{h}</th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {suppliers.map(s => (
                                <tr key={s.id} className={`hover:bg-gray-50 transition-colors ${s.status !== 'Active' ? 'opacity-60' : ''}`}>
                                    <td className="px-5 py-3.5">
                                        <div className="flex items-center gap-2">
                                            <p className="font-semibold text-gray-800">{s.company_name}</p>
                                            {s.is_primary && <span className="px-1.5 py-0.5 bg-mitra-gold text-mitra-brown text-xs font-bold rounded">PRIMARY</span>}
                                        </div>
                                        <p className="text-xs text-gray-400">{s.address || '—'}</p>
                                    </td>
                                    <td className="px-5 py-3.5 text-xs text-gray-600">{s.contact_person || '—'}</td>
                                    <td className="px-5 py-3.5 text-xs font-mono text-gray-600">{s.phone || '—'}</td>
                                    <td className="px-5 py-3.5">
                                        <Badge color={TYPE_COLORS[s.supplier_type] || 'gray'}>{s.supplier_type}</Badge>
                                    </td>
                                    <td className="px-5 py-3.5">
                                        <Badge color={s.status === 'Active' ? 'green' : 'red'}>{s.status}</Badge>
                                    </td>
                                    {canEdit && (
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <button onClick={() => { setSelected(s); setModal('form'); }}
                                                    className="text-xs text-blue-600 hover:text-blue-800 font-medium">Edit</button>
                                                <span className="text-gray-200">|</span>
                                                <button onClick={() => setDeleting(s)}
                                                    className="text-xs text-red-500 hover:text-red-700 font-medium">Delete</button>
                                            </div>
                                        </td>
                                    )}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <Modal isOpen={modal === 'form'} onClose={() => setModal(null)}
                title={selected ? `Edit: ${selected.company_name}` : 'Add Supplier'} size="lg">
                <SupplierForm supplier={selected} onClose={() => setModal(null)}
                    onSuccess={handleSuccess} />
            </Modal>

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete Supplier?"
                message={`"${deleting?.company_name}" will be deleted. This fails if materials are assigned to it.`}
                confirmLabel="Delete"
                confirmColor="red"
                loading={deleteLoading}
            />
        </div>
    );
}