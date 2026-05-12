// src/pages/materials/UnitsPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import FilterBar from '../../components/ui/FilterBar';
import ConfirmDialog from '../../components/ui/ConfirmDialog';

function UnitForm({ unit, onClose, onSuccess }) {
    const isEdit = !!unit;
    const [form, setForm] = useState({
        name: unit?.name || '',
        abbreviation: unit?.abbreviation || '',
        is_active: unit?.is_active ?? true,
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/units/${unit.id}/`, form);
                toast.success('Unit updated.');
            } else {
                await api.post('/units/', form);
                toast.success(`Unit "${form.name}" added.`);
            }
            onSuccess();
        } catch (err) {
            toast.error(err.response?.data?.name?.[0] || 'Failed to save unit.');
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Unit Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.name}
                        onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                        required placeholder="e.g. bag, pcs, liters" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Abbreviation</label>
                    <input className="form-input" value={form.abbreviation}
                        onChange={e => setForm(f => ({ ...f, abbreviation: e.target.value }))}
                        placeholder="e.g. kg, L" />
                </div>
            </div>
            <label className="flex items-center gap-3 cursor-pointer">
                <input type="checkbox" checked={form.is_active}
                    onChange={e => setForm(f => ({ ...f, is_active: e.target.checked }))}
                    className="w-4 h-4 rounded border-gray-300 text-mitra-gold" />
                <span className="text-sm font-semibold text-gray-700">Active</span>
            </label>
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Unit')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">Cancel</button>
            </div>
        </form>
    );
}

export default function UnitsPage() {
    const isAdmin = useAuthStore(s => s.isRole('Admin'));
    const qc = useQueryClient();
    const [modal, setModal] = useState(null);
    const [selected, setSelected] = useState(null);
    const [search, setSearch] = useState('');
    const [deleting, setDeleting] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['units-all', search],
        queryFn: () => api.get('/units/?active=all', {
            params: { search: search || undefined }
        }).then(r => r.data?.results || r.data || []),
    });
    const units = data || [];

    const handleSuccess = () => {
        qc.invalidateQueries(['units-all']);
        setModal(null);
    };

    const handleDelete = async () => {
        if (!deleting) return;
        setDeleteLoading(true);
        try {
            await api.delete(`/units/${deleting.id}/`);
            toast.success(`"${deleting.name}" deleted successfully`);
            qc.invalidateQueries(['units-all']);
            setDeleting(null);
        } catch (error) {
            toast.error(error.response?.data?.message || 'Failed to delete unit');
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
                        <span className="text-gray-600">Units of Measure</span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800">Units of Measure</h2>
                    <p className="text-sm text-gray-500 mt-0.5">{units.length} unit{units.length !== 1 ? 's' : ''}</p>
                </div>
                {isAdmin && (
                    <button onClick={() => { setSelected(null); setModal('form'); }}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Unit
                    </button>
                )}
            </div>

            <FilterBar
                search={search} onSearchChange={setSearch}
                searchPlaceholder="Search units by name or abbreviation..."
                onClear={() => setSearch('')}
            />

            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading units...</p>
                </div>
            ) : units.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📏" title="No units yet" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Unit Name</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Abbreviation</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Status</th>
                                {isAdmin && <th className="text-center px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {units.map(u => (
                                <tr key={u.id} className={`hover:bg-gray-50 transition-colors ${!u.is_active ? 'opacity-60' : ''}`}>
                                    <td className="px-5 py-3.5">
                                        <p className="font-semibold text-gray-800">{u.name}</p>
                                    </td>
                                    <td className="px-5 py-3.5 text-xs text-gray-600">{u.abbreviation || '—'}</td>
                                    <td className="px-5 py-3.5">
                                        <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                                            u.is_active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'
                                        }`}>
                                            {u.is_active ? 'Active' : 'Inactive'}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="px-5 py-3.5 text-center">
                                            <div className="flex items-center justify-center gap-3">
                                                <button onClick={() => { setSelected(u); setModal('form'); }}
                                                    className="text-xs text-blue-600 hover:text-blue-800 font-medium">Edit</button>
                                                <span className="text-gray-200">|</span>
                                                <button onClick={() => setDeleting(u)}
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
                title={selected ? `Edit Unit: ${selected.name}` : 'Add Unit of Measure'} size="sm">
                <UnitForm unit={selected} onClose={() => setModal(null)}
                    onSuccess={handleSuccess} />
            </Modal>

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete Unit?"
                message={`"${deleting?.name}" will be deleted. This fails if materials are assigned to it.`}
                confirmLabel="Delete"
                confirmColor="red"
                loading={deleteLoading}
            />
        </div>
    );
}