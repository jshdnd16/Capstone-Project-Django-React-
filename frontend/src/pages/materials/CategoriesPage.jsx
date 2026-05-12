// src/pages/materials/CategoriesPage.jsx

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import FilterBar from '../../components/ui/FilterBar';

function CategoryForm({ category, onClose, onSuccess }) {
    const isEdit = !!category;
    const [form, setForm] = useState({
        category_name: category?.category_name || '',
        description: category?.description || '',
    });
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/categories/${category.id}/`, form);
                toast.success('Category updated.');
                onSuccess();
            } else {
                const res = await api.post('/categories/', form);
                toast.success('Category created.');
                onSuccess(res.data);
            }
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to save category.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                    Category Name <span className="text-red-500">*</span>
                </label>
                <input className="form-input" value={form.category_name}
                    onChange={e => setForm(f => ({ ...f, category_name: e.target.value }))}
                    required placeholder="e.g. Construction Chemicals" />
            </div>
            <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Description</label>
                <textarea className="form-input" rows={3} value={form.description}
                    onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                    placeholder="Brief description of this category..." />
            </div>
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Add Category')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">Cancel</button>
            </div>
        </form>
    );
}

export default function CategoriesPage() {
    const isAdmin = useAuthStore(s => s.isRole('Admin'));
    const qc = useQueryClient();
    const [modal, setModal] = useState(null);
    const [selected, setSelected] = useState(null);
    const [deleting, setDeleting] = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['categories'],
        queryFn: () => api.get('/categories/').then(r => r.data?.results || r.data || []),
    });
    const categories = data || [];

    const handleDelete = async () => {
        setDeleteLoading(true);
        try {
            await api.delete(`/categories/${deleting.id}/`);
            qc.invalidateQueries(['categories']);
            toast.success(`"${deleting.category_name}" deleted successfully`);
            setDeleting(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Cannot delete — materials may be using this category.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const handleSuccess = () => {
        qc.invalidateQueries(['categories']);
        setModal(null);
    };

    return (
        <div className="space-y-5 max-w-6xl">
            <div className="flex items-center justify-between">
                <div>
                    <div className="flex items-center gap-2 text-xs text-gray-400 mb-1">
                        <Link to="/materials" className="hover:text-mitra-gold">Materials</Link>
                        <span>›</span>
                        <span className="text-gray-600">Categories</span>
                    </div>
                    <h2 className="text-xl font-bold text-gray-800">Material Categories</h2>
                </div>
                {isAdmin && (
                    <button onClick={() => { setSelected(null); setModal('form'); }}
                        className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg shadow-sm">
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Category
                    </button>
                )}
            </div>

            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <p className="text-gray-400 text-sm">Loading categories...</p>
                </div>
            ) : categories.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="🏷️" title="No categories" description="Add your first category." />
                </div>
            ) : (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-gray-50 border-b border-gray-100">
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Category</th>
                                <th className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Description</th>
                                <th className="text-center px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Materials</th>
                                {isAdmin && <th className="text-center px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">Actions</th>}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-50">
                            {categories.map(cat => (
                                <tr key={cat.id} className="hover:bg-gray-50 transition-colors">
                                    <td className="px-5 py-3.5">
                                        <div className="flex items-center gap-2">
                                            <div className="w-7 h-7 rounded-lg bg-amber-50 flex items-center justify-center text-amber-600 flex-shrink-0">
                                                🏷️
                                            </div>
                                            <span className="font-semibold text-gray-800">{cat.category_name}</span>
                                        </div>
                                    </td>
                                    <td className="px-5 py-3.5 text-xs text-gray-500">{cat.description || '—'}</td>
                                    <td className="px-5 py-3.5 text-center">
                                        <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold">
                                            {cat.material_count ?? '—'}
                                        </span>
                                    </td>
                                    {isAdmin && (
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center justify-center gap-3">
                                                <button onClick={() => { setSelected(cat); setModal('form'); }}
                                                    className="text-xs text-blue-600 hover:text-blue-800 font-medium">Edit</button>
                                                <span className="text-gray-200">|</span>
                                                <button onClick={() => setDeleting(cat)}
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
                title={selected ? `Edit: ${selected.category_name}` : 'Add Category'} size="sm">
                <CategoryForm category={selected} onClose={() => setModal(null)}
                    onSuccess={handleSuccess} />
            </Modal>

            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete Category?"
                message={`"${deleting?.category_name}" will be deleted. This fails if materials are assigned to it.`}
                confirmLabel="Delete"
                confirmColor="red"
                loading={deleteLoading}
            />
        </div>
    );
}