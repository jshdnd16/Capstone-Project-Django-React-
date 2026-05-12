// src/pages/architecture/ProjectsPage.jsx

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

const STATUS_COLORS = {
    Planning:   'blue',
    Active:     'green',
    'On Hold':  'yellow',
    Completed:  'gray',
    Cancelled:  'red',
};

const TYPE_ICONS = {
    Residential:  '🏠',
    Commercial:   '🏢',
    Government:   '🏛️',
    Renovation:   '🔨',
    Other:        '📋',
};

const STATUSES = ['Planning', 'Active', 'On Hold', 'Completed', 'Cancelled'];
const TYPES    = ['Residential', 'Commercial', 'Government', 'Renovation', 'Other'];

// ── Project Form ──────────────────────────────────────────

function ProjectForm({ project, onClose, onSuccess }) {
    const isEdit = !!project;
    const [form, setForm] = useState({
        project_name:    project?.project_name    || '',
        project_type:    project?.project_type    || 'Residential',
        client_name:     project?.client_name     || '',
        location:        project?.location        || '',
        status:          project?.status          || 'Planning',
        start_date:      project?.start_date      || '',
        target_end_date: project?.target_end_date || '',
        budget:          project?.budget          || '',
        description:     project?.description     || '',
    });
    const [loading, setLoading] = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/projects/${project.id}/`, form);
                toast.success('Project updated.');
            } else {
                await api.post('/projects/', form);
                toast.success('Project created.');
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to save project.');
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
                        Project Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.project_name}
                        onChange={e => set('project_name', e.target.value)} required
                        placeholder="e.g. Tiaong Residential Complex Phase 1" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Project Type</label>
                    <select className="form-input" value={form.project_type}
                        onChange={e => set('project_type', e.target.value)}>
                        {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Status</label>
                    <select className="form-input" value={form.status}
                        onChange={e => set('status', e.target.value)}>
                        {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Client / Owner <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.client_name}
                        onChange={e => set('client_name', e.target.value)} required
                        placeholder="Property owner or developer name" />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Location / Address</label>
                    <input className="form-input" value={form.location}
                        onChange={e => set('location', e.target.value)}
                        placeholder="Project site address" />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Start Date</label>
                    <input type="date" className="form-input" value={form.start_date}
                        onChange={e => set('start_date', e.target.value)} />
                </div>
                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Target End Date</label>
                    <input type="date" className="form-input" value={form.target_end_date}
                        onChange={e => set('target_end_date', e.target.value)} />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Budget (₱)</label>
                    <input type="number" step="0.01" min="0" className="form-input"
                        value={form.budget} onChange={e => set('budget', e.target.value)}
                        placeholder="Total approved budget" />
                </div>
                <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Description</label>
                    <textarea className="form-input" rows={3} value={form.description}
                        onChange={e => set('description', e.target.value)}
                        placeholder="Project scope, notes, objectives..." />
                </div>
            </div>
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Create Project')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Project Card ──────────────────────────────────────────

function ProjectCard({ project, canEdit, onEdit, onDelete }) {
    const budgetUsed = project.budget
        ? ((project.boq_total / Number(project.budget)) * 100).toFixed(1)
        : null;

    return (
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm hover:shadow-md transition-all duration-200 overflow-hidden flex flex-col">
            {/* Color bar based on status */}
            <div className={`h-1.5 flex-shrink-0 ${
                project.status === 'Active'    ? 'bg-green-400' :
                project.status === 'Planning'  ? 'bg-blue-400'  :
                project.status === 'On Hold'   ? 'bg-yellow-400':
                project.status === 'Completed' ? 'bg-gray-400'  : 'bg-red-400'
            }`} />

            <div className="p-5 flex flex-col flex-1">
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <span className="text-xl">{TYPE_ICONS[project.project_type] || '📋'}</span>
                        <div>
                            <p className="text-xs font-mono text-gray-400">{project.project_code}</p>
                            <Badge color={STATUS_COLORS[project.status] || 'gray'}>{project.status}</Badge>
                        </div>
                    </div>
                    {project.pending_requests > 0 && (
                        <span className="flex items-center gap-1 px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full text-xs font-bold">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M12 9v2m0 4h.01M5.07 19H19a2 2 0 001.75-2.75L13.74 4a2 2 0 00-3.48 0L3.25 16.25A2 2 0 005.07 19z" />
                            </svg>
                            {project.pending_requests} request{project.pending_requests !== 1 ? 's' : ''}
                        </span>
                    )}
                </div>

                {/* Name */}
                <h3 className="font-bold text-gray-800 text-sm leading-snug mb-1"
                    style={{ display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                    {project.project_name}
                </h3>
                <p className="text-xs text-gray-500 mb-3">{project.client_name}</p>

                {/* Dates */}
                {(project.start_date || project.target_end_date) && (
                    <div className="flex items-center gap-1.5 text-xs text-gray-400 mb-3">
                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        {project.start_date ? format(new Date(project.start_date), 'MMM d, yyyy') : '?'}
                        {' '}&rarr;{' '}
                        {project.target_end_date ? format(new Date(project.target_end_date), 'MMM d, yyyy') : '?'}
                    </div>
                )}

                {/* BOQ stats */}
                <div className="flex items-center justify-between text-xs mb-3 px-3 py-2 bg-gray-50 rounded-lg">
                    <div>
                        <p className="text-gray-400">BOQ Items</p>
                        <p className="font-bold text-gray-700">{project.boq_count || 0}</p>
                    </div>
                    <div className="text-right">
                        <p className="text-gray-400">Estimated Cost</p>
                        <p className="font-bold text-gray-700">₱{fmt(project.boq_total)}</p>
                    </div>
                </div>

                {/* Budget progress */}
                {budgetUsed !== null && (
                    <div className="mb-4">
                        <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-400">Budget utilization</span>
                            <span className={`font-semibold ${
                                Number(budgetUsed) > 100 ? 'text-red-600' :
                                Number(budgetUsed) > 80  ? 'text-yellow-600' : 'text-green-600'
                            }`}>{budgetUsed}%</span>
                        </div>
                        <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                            <div className={`h-full rounded-full transition-all ${
                                Number(budgetUsed) > 100 ? 'bg-red-500' :
                                Number(budgetUsed) > 80  ? 'bg-yellow-400' : 'bg-green-400'
                            }`} style={{ width: `${Math.min(Number(budgetUsed), 100)}%` }} />
                        </div>
                        <p className="text-xs text-gray-400 mt-1 text-right">Budget: ₱{fmt(project.budget)}</p>
                    </div>
                )}

                {/* Actions */}
                <div className="mt-auto flex gap-2 pt-3 border-t border-gray-100">
                    <Link to={`/projects/${project.id}`}
                        className="flex-1 py-2 text-center text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors">
                        Open
                    </Link>
                    {canEdit && (
                        <>
                            <button onClick={() => onEdit(project)}
                                className="flex-1 py-2 text-xs font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors">
                                Edit
                            </button>
                            <button onClick={() => onDelete(project)}
                                className="px-3 py-2 text-xs font-semibold text-red-500 bg-red-50 hover:bg-red-100 rounded-lg transition-colors">
                                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                </svg>
                            </button>
                        </>
                    )}
                </div>
            </div>
        </div>
    );
}

// ── Main Component ────────────────────────────────────────

export default function ProjectsPage() {
    const isRole  = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Architect');
    const qc      = useQueryClient();

    const [search, setSearch]           = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [typeFilter, setTypeFilter]   = useState('');
    const [modal, setModal]             = useState(null);
    const [selected, setSelected]       = useState(null);
    const [deleting, setDeleting]       = useState(null);
    const [deleteLoading, setDeleteLoading] = useState(false);

    const { data, isLoading } = useQuery({
        queryKey: ['projects', search, statusFilter, typeFilter],
        queryFn: () => api.get('/projects/', {
            params: {
                search: search  || undefined,
                status: statusFilter || undefined,
                type:   typeFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const projects = data || [];

    const handleDelete = async () => {
        setDeleteLoading(true);
        try {
            await api.delete(`/projects/${deleting.id}/`);
            qc.invalidateQueries(['projects']);
            toast.success('Project deleted.');
            setDeleting(null);
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to delete project.');
        } finally {
            setDeleteLoading(false);
        }
    };

    const openCreate = ()  => { setSelected(null); setModal('form'); };
    const openEdit   = (p) => { setSelected(p);    setModal('form'); };
    const closeModal = ()  => { setModal(null); setSelected(null); };

    // Status tab counts
    const statusCounts = {
        '':          projects.length,
        'Active':    projects.filter(p => p.status === 'Active').length,
        'Planning':  projects.filter(p => p.status === 'Planning').length,
        'On Hold':   projects.filter(p => p.status === 'On Hold').length,
        'Completed': projects.filter(p => p.status === 'Completed').length,
    };

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">Projects</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {isLoading ? '...' : `${projects.length} project${projects.length !== 1 ? 's' : ''}`}
                    </p>
                </div>
                <div className="flex gap-2">
                    <Link to="/material-requests"
                        className="flex items-center gap-1.5 bg-orange-50 border border-orange-200 text-orange-700 font-semibold text-sm px-3 py-2.5 rounded-lg transition-colors hover:bg-orange-100">
                        📦 Material Requests
                    </Link>
                    {canEdit && (
                        <button onClick={openCreate}
                            className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm">
                            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M12 4v16m8-8H4" />
                            </svg>
                            New Project
                        </button>
                    )}
                </div>
            </div>

            {/* Status tabs */}
            <div className="flex flex-wrap gap-2">
                {[
                    { value: '',          label: 'All' },
                    { value: 'Active',    label: 'Active' },
                    { value: 'Planning',  label: 'Planning' },
                    { value: 'On Hold',   label: 'On Hold' },
                    { value: 'Completed', label: 'Completed' },
                ].map(tab => (
                    <button key={tab.value} onClick={() => setStatusFilter(tab.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                            statusFilter === tab.value
                                ? 'bg-mitra-gold text-mitra-brown'
                                : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
                        }`}>
                        {tab.label}
                        <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-xs ${statusFilter === tab.value ? 'bg-mitra-brown/20' : 'bg-gray-100'}`}>
                            {statusCounts[tab.value] ?? 0}
                        </span>
                    </button>
                ))}
            </div>

            {/* Filters */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search project name, code, client..."
                filters={[
                    {
                        value: typeFilter, onChange: setTypeFilter,
                        placeholder: 'All Types',
                        options: TYPES.map(t => ({ value: t, label: `${TYPE_ICONS[t]} ${t}` })),
                    },
                ]}
                onClear={() => { setSearch(''); setTypeFilter(''); }}
            />

            {/* Grid */}
            {isLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {[...Array(6)].map((_, i) => (
                        <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden animate-pulse h-64">
                            <div className="h-1.5 bg-gray-200" />
                            <div className="p-5 space-y-3">
                                <div className="h-4 bg-gray-200 rounded w-1/2" />
                                <div className="h-5 bg-gray-200 rounded w-3/4" />
                                <div className="h-3 bg-gray-100 rounded w-2/3" />
                            </div>
                        </div>
                    ))}
                </div>
            ) : projects.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="🏗️" title="No projects found"
                        description={search || statusFilter || typeFilter
                            ? 'Try adjusting your filters.'
                            : 'Create your first architecture project to get started.'}
                        action={canEdit && !search && (
                            <button onClick={openCreate}
                                className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                                Create First Project
                            </button>
                        )}
                    />
                </div>
            ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {projects.map(p => (
                        <ProjectCard
                            key={p.id}
                            project={p}
                            canEdit={canEdit}
                            onEdit={openEdit}
                            onDelete={setDeleting}
                        />
                    ))}
                </div>
            )}

            {/* Form modal */}
            <Modal isOpen={modal === 'form'} onClose={closeModal}
                title={selected ? `Edit: ${selected.project_name}` : 'New Project'}
                size="lg">
                <ProjectForm project={selected} onClose={closeModal}
                    onSuccess={() => { qc.invalidateQueries(['projects']); closeModal(); }} />
            </Modal>

            {/* Delete dialog */}
            <ConfirmDialog
                isOpen={!!deleting}
                onClose={() => setDeleting(null)}
                onConfirm={handleDelete}
                title="Delete Project?"
                message={`"${deleting?.project_name}" and all its BOQ items will be permanently deleted. Material requests must be removed first.`}
                confirmLabel="Delete Project"
                confirmColor="red"
                loading={deleteLoading}
            />
        </div>
    );
}