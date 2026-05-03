// src/pages/materials/UnitsPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';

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

    const { data, isLoading } = useQuery({
        queryKey: ['units-all'],
        queryFn: () => api.get('/units/?active=all').then(r => r.data?.results || r.data || []),
    });
    const units = data || [];

    return (
        <div className="space-y-5 max-w-2xl">
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                        <Link to="/materials" className="hover:text-mitra-gold">Materials</Link>
                        <span>›</span>
                        <span className="text-gray-600">Units of Measure</span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800">Units of Measure</h2>
                </div>
                {isAdmin && (
                    <button onClick={() => { setSelected(null); setModal('form'); }}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm">
                        + Add Unit
                    </button>
                )}
            </div>

            {isLoading ? (
                <p className="text-gray-400 text-sm text-center py-8">Loading units...</p>
            ) : units.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="📏" title="No units yet" />
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <div className="grid grid-cols-3 gap-3 p-5">
                        {units.map(u => (
                            <div key={u.id}
                                className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${u.is_active ? 'border-gray-200 bg-gray-50' : 'border-red-100 bg-red-50 opacity-60'
                                    }`}>
                                <div>
                                    <p className="text-sm font-semibold text-gray-700">{u.name}</p>
                                    {u.abbreviation && <p className="text-xs text-gray-400">{u.abbreviation}</p>}
                                </div>
                                {isAdmin && (
                                    <button onClick={() => { setSelected(u); setModal('form'); }}
                                        className="text-xs text-blue-600 hover:text-blue-800 font-medium ml-2">
                                        Edit
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <Modal isOpen={modal === 'form'} onClose={() => setModal(null)}
                title={selected ? `Edit Unit: ${selected.name}` : 'Add Unit of Measure'} size="sm">
                <UnitForm unit={selected} onClose={() => setModal(null)}
                    onSuccess={() => { qc.invalidateQueries(['units-all']); qc.invalidateQueries(['units']); setModal(null); }} />
            </Modal>
        </div>
    );
}