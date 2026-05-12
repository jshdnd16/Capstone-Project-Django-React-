// // src/pages/architecture/ProjectDetailPage.jsx

// import { useState } from 'react';
// import { useParams, Link, useNavigate } from 'react-router-dom';
// import { useQuery, useQueryClient } from '@tanstack/react-query';
// import { toast } from 'react-hot-toast';
// import { format } from 'date-fns';
// import api from '../../api/axios';
// import useAuthStore from '../../store/authStore';
// import Badge from '../../components/ui/Badge';
// import Modal from '../../components/ui/Modal';
// import ConfirmDialog from '../../components/ui/ConfirmDialog';
// import EmptyState from '../../components/ui/EmptyState';
// import ExpandableText from '../../components/ui/ExpandableText';

// const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

// const STATUS_COLORS = { Planning:'blue', Active:'green', 'On Hold':'yellow', Completed:'gray', Cancelled:'red' };
// const PHASES = ['Site Preparation','Foundation','Structural','Masonry','Roofing','Finishing','Electrical','Plumbing','Other'];

// // ── BOQ Item Form ─────────────────────────────────────────

// function BOQItemForm({ projectId, item, materials, onClose, onSuccess }) {
//     const isEdit = !!item;
//     const [form, setForm] = useState({
//         material:        item?.material || '',
//         phase:           item?.phase    || 'Other',
//         quantity_needed: item?.quantity_needed || '',
//         unit_cost:       item?.unit_cost       || '',
//         notes:           item?.notes           || '',
//     });
//     const [loading, setLoading] = useState(false);
//     const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

//     // Auto-fill unit cost from material's current_cost
//     const handleMaterialChange = (matId) => {
//         const mat = materials.find(m => m.id === Number(matId));
//         set('material', matId);
//         if (mat && !isEdit) set('unit_cost', mat.current_cost || '');
//     };

//     const estimated = (Number(form.quantity_needed) || 0) * (Number(form.unit_cost) || 0);

//     const handleSubmit = async (e) => {
//         e.preventDefault();
//         setLoading(true);
//         try {
//             if (isEdit) {
//                 await api.patch(`/boq/${item.id}/`, form);
//                 toast.success('BOQ item updated.');
//             } else {
//                 await api.post(`/projects/${projectId}/boq/`, form);
//                 toast.success('BOQ item added.');
//             }
//             onSuccess();
//         } catch (err) {
//             const errors = err.response?.data;
//             if (errors && typeof errors === 'object') {
//                 Object.entries(errors).forEach(([k, v]) =>
//                     toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
//                 );
//             } else {
//                 toast.error('Failed to save BOQ item.');
//             }
//         } finally {
//             setLoading(false);
//         }
//     };

//     return (
//         <form onSubmit={handleSubmit} className="space-y-4">
//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div className="sm:col-span-2">
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//                         Material <span className="text-red-500">*</span>
//                     </label>
//                     <select className="form-input" value={form.material}
//                         onChange={e => handleMaterialChange(e.target.value)} required>
//                         <option value="">— Select Material —</option>
//                         {materials.map(m => (
//                             <option key={m.id} value={m.id}>
//                                 {m.name.length > 67 ? m.name.slice(0, 67) + '…' : m.name} ({m.unit})
//                                 {m.current_stock != null ? ` — Stock: ${m.current_stock}` : ''}
//                             </option>
//                             // label: m.name.length > 25 ? m.name.slice(0, 25) + '…' : m.name
//                         ))}
//                     </select>
//                 </div>
//                 <div>
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Phase</label>
//                     <select className="form-input" value={form.phase}
//                         onChange={e => set('phase', e.target.value)}>
//                         {PHASES.map(p => <option key={p} value={p}>{p}</option>)}
//                     </select>
//                 </div>
//                 <div>
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//                         Quantity <span className="text-red-500">*</span>
//                     </label>
//                     <input type="number" step="0.01" min="0.01" className="form-input"
//                         value={form.quantity_needed}
//                         onChange={e => set('quantity_needed', e.target.value)} required />
//                 </div>
//                 <div>
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
//                         Unit Cost (₱) <span className="text-red-500">*</span>
//                     </label>
//                     <input type="number" step="0.01" min="0" className="form-input"
//                         value={form.unit_cost}
//                         onChange={e => set('unit_cost', e.target.value)} required />
//                 </div>
//                 <div className="sm:col-span-2">
//                     <div className="flex items-center justify-between px-4 py-3 bg-amber-50 border border-amber-200 rounded-xl">
//                         <span className="text-sm font-semibold text-amber-800">Estimated Cost</span>
//                         <span className="text-xl font-bold text-amber-900">₱{fmt(estimated)}</span>
//                     </div>
//                 </div>
//                 <div className="sm:col-span-2">
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Notes</label>
//                     <textarea className="form-input" rows={2} value={form.notes}
//                         onChange={e => set('notes', e.target.value)}
//                         placeholder="Specifications, alternatives, conditions..." />
//                 </div>
//             </div>
//             <div className="flex gap-3 pt-2">
//                 <button type="submit" disabled={loading}
//                     className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
//                     {loading ? 'Saving...' : (isEdit ? 'Update' : 'Add to BOQ')}
//                 </button>
//                 <button type="button" onClick={onClose}
//                     className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
//                     Cancel
//                 </button>
//             </div>
//         </form>
//     );
// }

// // ── Material Request Form ─────────────────────────────────

// function MaterialRequestForm({ projectId, materials, onClose, onSuccess }) {
//     const [form, setForm] = useState({ urgency: 'Normal', purpose: '' });
//     const [items, setItems] = useState([{ material: '', quantity_needed: '', notes: '' }]);
//     const [loading, setLoading] = useState(false);
//     const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

//     const addItem    = ()  => setItems(p => [...p, { material: '', quantity_needed: '', notes: '' }]);
//     const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));
//     const updateItem = (i, k, v) => setItems(p => p.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

//     const handleSubmit = async (e) => {
//         e.preventDefault();
//         const validItems = items.filter(i => i.material && i.quantity_needed);
//         if (!validItems.length) { toast.error('Add at least one item.'); return; }
//         setLoading(true);
//         try {
//             await api.post('/material-requests/create/', {
//                 project: projectId,
//                 urgency: form.urgency,
//                 purpose: form.purpose,
//                 items: validItems.map(i => ({
//                     material:        Number(i.material),
//                     quantity_needed: Number(i.quantity_needed),
//                     notes:           i.notes,
//                 })),
//             });
//             toast.success('Material request submitted.');
//             onSuccess();
//         } catch (err) {
//             const errors = err.response?.data;
//             if (errors && typeof errors === 'object') {
//                 Object.entries(errors).forEach(([k, v]) =>
//                     toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
//                 );
//             } else {
//                 toast.error('Failed to submit request.');
//             }
//         } finally {
//             setLoading(false);
//         }
//     };

//     const URGENCY_COLORS = { Low:'gray', Normal:'blue', High:'yellow', Critical:'red' };

//     return (
//         <form onSubmit={handleSubmit} className="space-y-4">
//             {/* Urgency + Purpose */}
//             <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
//                 <div>
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Urgency</label>
//                     <select className="form-input" value={form.urgency} onChange={e => set('urgency', e.target.value)}>
//                         {['Low', 'Normal', 'High', 'Critical'].map(u => <option key={u} value={u}>{u}</option>)}
//                     </select>
//                 </div>
//                 <div className="sm:col-span-2">
//                     <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Purpose / Reason</label>
//                     <textarea className="form-input" rows={2} value={form.purpose}
//                         onChange={e => set('purpose', e.target.value)}
//                         placeholder="What are these materials needed for?" />
//                 </div>
//             </div>

//             {/* Items */}
//             <div className="border border-gray-200 rounded-xl overflow-hidden">
//                 <div className="bg-gray-50 px-4 py-3 flex items-center justify-between">
//                     <h4 className="text-xs font-bold text-gray-600 uppercase tracking-wide">Materials Needed</h4>
//                     <button type="button" onClick={addItem}
//                         className="text-xs font-semibold text-mitra-brown bg-mitra-gold hover:bg-mitra-gold-dark px-3 py-1.5 rounded-lg">
//                         + Add Item
//                     </button>
//                 </div>
//                 <div className="divide-y divide-gray-100">
//                     {items.map((item, i) => (
//                         <div key={i} className="p-4 grid grid-cols-12 gap-2 items-end">
//                             <div className="col-span-12 sm:col-span-6">
//                                 <label className="block text-xs text-gray-500 mb-1">Material</label>
//                                 <select className="form-input text-sm" value={item.material}
//                                     onChange={e => updateItem(i, 'material', e.target.value)} required>
//                                     <option value="">— Select —</option>
//                                     {materials.map(m => (
//                                         <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
//                                     ))}
//                                 </select>
//                             </div>
//                             <div className="col-span-5 sm:col-span-4">
//                                 <label className="block text-xs text-gray-500 mb-1">Quantity</label>
//                                 <input type="number" step="0.01" min="0.01" className="form-input text-sm"
//                                     value={item.quantity_needed}
//                                     onChange={e => updateItem(i, 'quantity_needed', e.target.value)} required />
//                             </div>
//                             <div className="col-span-1">
//                                 {items.length > 1 && (
//                                     <button type="button" onClick={() => removeItem(i)}
//                                         className="w-8 h-8 flex items-center justify-center text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
//                                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                                             <path d="M6 18L18 6M6 6l12 12" />
//                                         </svg>
//                                     </button>
//                                 )}
//                             </div>
//                         </div>
//                     ))}
//                 </div>
//             </div>

//             <div className="flex gap-3 pt-2">
//                 <button type="submit" disabled={loading}
//                     className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg disabled:opacity-50">
//                     {loading ? 'Submitting...' : 'Submit Request'}
//                 </button>
//                 <button type="button" onClick={onClose}
//                     className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
//                     Cancel
//                 </button>
//             </div>
//         </form>
//     );
// }

// // ── Main Page ─────────────────────────────────────────────

// export default function ProjectDetailPage() {
//     const { id }  = useParams();
//     const isRole  = useAuthStore(s => s.isRole);
//     const canEdit = isRole('Admin', 'Architect');
//     const canApprove = isRole('Admin', 'Warehouse');
//     const qc      = useQueryClient();

//     const [activeTab, setActiveTab]       = useState('boq');
//     const [modal, setModal]               = useState(null);
//     const [selectedBOQ, setSelectedBOQ]   = useState(null);
//     const [deleteBOQ, setDeleteBOQ]       = useState(null);
//     const [phaseRequestConfirm, setPhaseRequestConfirm] = useState(null);
//     const [phaseFilter, setPhaseFilter]   = useState('');

//     const { data: project, isLoading: projLoading } = useQuery({
//         queryKey: ['project', id],
//         queryFn: () => api.get(`/projects/${id}/`).then(r => r.data),
//     });

//     const { data: boqSummary } = useQuery({
//         queryKey: ['boq-summary', id],
//         queryFn: () => api.get(`/projects/${id}/boq/summary/`).then(r => r.data),
//         enabled: activeTab === 'boq',
//     });

//     const { data: requests, isLoading: reqLoading } = useQuery({
//         queryKey: ['material-requests', id],
//         queryFn: () => api.get('/material-requests/', { params: { project: id } }).then(r => r.data?.results || r.data || []),
//         enabled: activeTab === 'requests',
//     });

//     const { data: materialsData } = useQuery({
//         queryKey: ['materials-active'],
//         queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
//     });
//     const materials = materialsData || [];

//     const refresh = () => {
//         qc.invalidateQueries(['project', id]);
//         qc.invalidateQueries(['boq-summary', id]);
//         qc.invalidateQueries(['material-requests', id]);
//     };

//     const handleDeleteBOQ = async () => {
//         try {
//             await api.delete(`/boq/${deleteBOQ.id}/`);
//             toast.success('BOQ item removed.');
//             refresh();
//             setDeleteBOQ(null);
//         } catch { toast.error('Failed to delete BOQ item.'); }
//     };

//     const handleApprove = async (reqId, action) => {
//         try {
//             await api.post(`/material-requests/${reqId}/approve/`, { action });
//             toast.success(`Request ${action === 'approve' ? 'approved' : 'rejected'}.`);
//             refresh();
//         } catch (err) {
//             toast.error(err.response?.data?.error || 'Action failed.');
//         }
//     };

//     const handleIssue = async (reqId) => {
//         try {
//             await api.post(`/material-requests/${reqId}/issue/`);
//             toast.success('Materials issued. Stock deducted.');
//             refresh();
//         } catch (err) {
//             toast.error(err.response?.data?.error || 'Failed to issue materials.');
//         }
//     };

//     const handleCancelRequest = async (reqId) => {
//         try {
//             await api.post(`/material-requests/${reqId}/cancel/`);
//             toast.success('Request cancelled.');
//             refresh();
//         } catch (err) {
//             toast.error(err.response?.data?.error || 'Failed to cancel.');
//         }
//     };

//     const handleCreatePhaseRequest = async (phaseName) => {
//         try {
//             // Get all BOQ items for this phase
//             const phaseItems = project.boq_items?.filter(item => item.phase === phaseName) || [];

//             if (phaseItems.length === 0) {
//                 toast.error('No items found for this phase.');
//                 return;
//             }

//             // Create material request items from BOQ items
//             const requestItems = phaseItems.map(item => ({
//                 material: item.material,
//                 quantity_needed: item.quantity_needed,
//                 notes: `BOQ: ${item.notes || ''}`.trim(),
//             }));

//             await api.post('/material-requests/create/', {
//                 project: id,
//                 urgency: 'Normal',
//                 purpose: `Material request for ${phaseName} phase`,
//                 items: requestItems,
//             });

//             toast.success(`Material request created for ${phaseName} phase with ${requestItems.length} item${requestItems.length !== 1 ? 's' : ''}.`);
//             setPhaseRequestConfirm(null);
//             refresh();
//         } catch (err) {
//             const errors = err.response?.data;
//             if (errors && typeof errors === 'object') {
//                 Object.entries(errors).forEach(([k, v]) =>
//                     toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
//                 );
//             } else {
//                 toast.error('Failed to create material request.');
//             }
//         }
//     };

//     if (projLoading) {
//         return (
//             <div className="flex items-center justify-center py-24">
//                 <p className="text-gray-400 text-sm">Loading project...</p>
//             </div>
//         );
//     }
//     if (!project) {
//         return <div className="text-center py-24"><p className="text-gray-500">Project not found.</p></div>;
//     }

//     const REQUEST_STATUS_COLORS = { Pending:'yellow', Approved:'blue', Rejected:'red', Issued:'green', Cancelled:'gray' };
//     const URGENCY_COLORS        = { Low:'gray', Normal:'blue', High:'yellow', Critical:'red' };

//     const filteredBOQItems = project.boq_items?.filter(item =>
//         !phaseFilter || item.phase === phaseFilter
//     ) || [];

//     return (
//         <div className="space-y-5 max-w-6xl">

//             {/* Breadcrumb */}
//             <div className="flex items-center gap-2 text-xs text-gray-400">
//                 <Link to="/projects" className="hover:text-mitra-gold">Projects</Link>
//                 <span>›</span>
//                 <span className="text-gray-600">{project.project_code}</span>
//             </div>

//             {/* Project header */}
//             <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-6">
//                 <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
//                     <div className="flex-1">
//                         <div className="flex items-center gap-3 mb-2 flex-wrap">
//                             <span className="font-mono text-xs bg-gray-100 text-gray-500 px-2 py-1 rounded">
//                                 {project.project_code}
//                             </span>
//                             <Badge color={STATUS_COLORS[project.status] || 'gray'}>{project.status}</Badge>
//                             <span className="text-xs text-gray-400">{project.project_type}</span>
//                         </div>
//                         <h2 className="text-2xl font-bold text-gray-800 mb-1">{project.project_name}</h2>
//                         <p className="text-sm text-gray-500">
//                             Client: <span className="font-semibold text-gray-700">{project.client_name}</span>
//                         </p>
//                         {project.location && (
//                             <p className="text-xs text-gray-400 mt-1">📍 {project.location}</p>
//                         )}
//                         {project.description && (
//                             <p className="text-xs text-gray-500 mt-2 leading-relaxed">
//                                 <ExpandableText text={project.description} maxLength={120} />
//                             </p>
//                         )}
//                     </div>

//                     {/* Stats */}
//                     <div className="grid grid-cols-3 gap-4 flex-shrink-0">
//                         <div className="text-center px-3 py-2 bg-blue-50 rounded-xl">
//                             <p className="text-xs text-blue-500 font-semibold">BOQ Items</p>
//                             <p className="text-xl font-bold text-blue-700">{project.boq_items?.length || 0}</p>
//                         </div>
//                         <div className="text-center px-3 py-2 bg-amber-50 rounded-xl">
//                             <p className="text-xs text-amber-500 font-semibold">Estimated</p>
//                             <p className="text-sm font-bold text-amber-700">₱{fmt(project.boq_total)}</p>
//                         </div>
//                         <div className="text-center px-3 py-2 bg-orange-50 rounded-xl">
//                             <p className="text-xs text-orange-500 font-semibold">Requests</p>
//                             <p className="text-xl font-bold text-orange-700">{project.pending_requests || 0}</p>
//                         </div>
//                     </div>
//                 </div>

//                 {/* Dates + Budget row */}
//                 <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-5 pt-5 border-t border-gray-100">
//                     <div>
//                         <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Start Date</p>
//                         <p className="text-sm font-semibold text-gray-700 mt-0.5">
//                             {project.start_date ? format(new Date(project.start_date), 'MMM d, yyyy') : '—'}
//                         </p>
//                     </div>
//                     <div>
//                         <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Target End</p>
//                         <p className="text-sm font-semibold text-gray-700 mt-0.5">
//                             {project.target_end_date ? format(new Date(project.target_end_date), 'MMM d, yyyy') : '—'}
//                         </p>
//                     </div>
//                     <div>
//                         <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Budget</p>
//                         <p className="text-sm font-semibold text-gray-700 mt-0.5">
//                             {project.budget ? `₱${fmt(project.budget)}` : '—'}
//                         </p>
//                     </div>
//                     <div>
//                         <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Created By</p>
//                         <p className="text-sm font-semibold text-gray-700 mt-0.5">{project.created_by_name || '—'}</p>
//                     </div>
//                 </div>
//             </div>

//             {/* Tabs */}
//             <div className="flex gap-2 border-b border-gray-200">
//                 {[
//                     { value: 'boq',      label: '📋 Bill of Quantities' },
//                     { value: 'requests', label: '📦 Material Requests' },
//                 ].map(tab => (
//                     <button key={tab.value} onClick={() => setActiveTab(tab.value)}
//                         className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors -mb-px ${
//                             activeTab === tab.value
//                                 ? 'border-mitra-gold text-mitra-brown'
//                                 : 'border-transparent text-gray-500 hover:text-gray-700'
//                         }`}>
//                         {tab.label}
//                     </button>
//                 ))}
//             </div>

//             {/* ── BOQ Tab ── */}
//             {activeTab === 'boq' && (
//                 <div className="space-y-4">
//                     <div className="flex items-center justify-between flex-wrap gap-3">
//                         {/* Phase filter */}
//                         <div className="flex flex-wrap gap-2">
//                             <button onClick={() => setPhaseFilter('')}
//                                 className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${!phaseFilter ? 'bg-mitra-gold text-mitra-brown' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
//                                 All Phases
//                             </button>
//                             {PHASES.map(ph => {
//                                 const count = project.boq_items?.filter(i => i.phase === ph).length || 0;
//                                 if (!count) return null;
//                                 return (
//                                     <button key={ph} onClick={() => setPhaseFilter(ph)}
//                                         className={`px-2.5 py-1 rounded-lg text-xs font-semibold ${phaseFilter === ph ? 'bg-mitra-gold text-mitra-brown' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}>
//                                         {ph} ({count})
//                                     </button>
//                                 );
//                             })}
//                         </div>
//                         {canEdit && (
//                             <button onClick={() => { setSelectedBOQ(null); setModal('boq'); }}
//                                 className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2 rounded-lg">
//                                 <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
//                                     <path d="M12 4v16m8-8H4" />
//                                 </svg>
//                                 Add BOQ Item
//                             </button>
//                         )}
//                     </div>

//                     {/* BOQ summary card */}
//                     {boqSummary && (
//                         <div className="bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
//                             <div className="px-5 py-4 bg-mitra-brown flex items-center justify-between">
//                                 <h3 className="font-bold text-white">Bill of Quantities Summary</h3>
//                                 <div className="text-right">
//                                     <p className="text-xs text-gray-400">Grand Total</p>
//                                     <p className="text-xl font-bold text-mitra-gold">₱{fmt(boqSummary.grand_total)}</p>
//                                 </div>
//                             </div>

//                             {/* By phase */}
//                             {boqSummary.phases?.length === 0 ? (
//                                 <div className="p-8 text-center text-gray-400 text-sm">No BOQ items yet.</div>
//                             ) : (
//                                 boqSummary.phases?.map(phase => (
//                                     <div key={phase.phase} className="border-t border-gray-100">
//                                         <div className="px-5 py-3 bg-gray-50 flex items-center justify-between">
//                                             <span className="text-xs font-bold text-gray-600 uppercase tracking-wide">
//                                                 {phase.phase}
//                                             </span>
//                                             <div className="flex items-center gap-3">
//                                                 {canEdit && phase.items.length > 0 && (
//                                                     <button
//                                                         onClick={() => setPhaseRequestConfirm(phase.phase)}
//                                                         className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
//                                                         title="Create material request for this phase"
//                                                     >
//                                                         📦 Request Phase
//                                                     </button>
//                                                 )}
//                                                 <span className="text-xs font-bold text-gray-700">₱{fmt(phase.phase_total)}</span>
//                                             </div>
//                                         </div>
//                                         <table className="w-full text-sm">
//                                             <tbody className="divide-y divide-gray-50">
//                                                 {phase.items.map(item => (
//                                                     <tr key={item.id} className="hover:bg-gray-50 transition-colors">
//                                                         <td className="px-5 py-3">
//                                                             <p className="font-semibold text-gray-800">{item.material_name}</p>
//                                                             {item.sku && <p className="text-xs text-gray-400 font-mono">{item.sku}</p>}
//                                                         </td>
//                                                         <td className="px-5 py-3 text-xs text-gray-500 text-right">
//                                                             {item.quantity_needed} {item.material_unit}
//                                                         </td>
//                                                         <td className="px-5 py-3 text-xs text-gray-500 text-right">
//                                                             ₱{fmt(item.unit_cost)}
//                                                         </td>
//                                                         <td className="px-5 py-3 font-mono font-bold text-gray-800 text-right">
//                                                             ₱{fmt(item.estimated_cost)}
//                                                         </td>
//                                                         {canEdit && (
//                                                             <td className="px-3 py-3">
//                                                                 <div className="flex items-center gap-1">
//                                                                     <button
//                                                                         onClick={() => {
//                                                                             const boqItem = project.boq_items?.find(b => b.id === item.id);
//                                                                             setSelectedBOQ(boqItem);
//                                                                             setModal('boq');
//                                                                         }}
//                                                                         className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors">
//                                                                         <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                                                                             <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
//                                                                         </svg>
//                                                                     </button>
//                                                                     <button
//                                                                         onClick={() => setDeleteBOQ(item)}
//                                                                         className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded transition-colors">
//                                                                         <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//                                                                             <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
//                                                                         </svg>
//                                                                     </button>
//                                                                 </div>
//                                                             </td>
//                                                         )}
//                                                     </tr>
//                                                 ))}
//                                             </tbody>
//                                         </table>
//                                     </div>
//                                 ))
//                             )}
//                         </div>
//                     )}

//                     {/* Request materials from BOQ */}
//                     {canEdit && (project.boq_items?.length || 0) > 0 && (
//                         <button onClick={() => setModal('request')}
//                             className="w-full py-3 bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 font-semibold text-sm rounded-xl transition-colors">
//                             📦 Create Material Request from BOQ
//                         </button>
//                     )}
//                 </div>
//             )}

//             {/* ── Material Requests Tab ── */}
//             {activeTab === 'requests' && (
//                 <div className="space-y-4">
//                     <div className="flex items-center justify-between">
//                         <h3 className="font-bold text-gray-700">Material Requests</h3>
//                         {canEdit && (
//                             <button onClick={() => setModal('request')}
//                                 className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2 rounded-lg">
//                                 + New Request
//                             </button>
//                         )}
//                     </div>

//                     {reqLoading ? (
//                         <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-12">
//                             <p className="text-gray-400 text-sm">Loading requests...</p>
//                         </div>
//                     ) : !requests?.length ? (
//                         <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
//                             <EmptyState icon="📦" title="No material requests"
//                                 description="Submit a material request when you need items from the warehouse."
//                                 action={canEdit && (
//                                     <button onClick={() => setModal('request')}
//                                         className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
//                                         New Request
//                                     </button>
//                                 )}
//                             />
//                         </div>
//                     ) : (
//                         <div className="space-y-3">
//                             {requests.map(req => (
//                                 <div key={req.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
//                                     {/* Header - Compact */}
//                                     <div className="flex items-center justify-between mb-3">
//                                         <div className="flex items-center gap-2">
//                                             <span className="text-sm font-bold text-gray-800">#{req.id}</span>
//                                             <Badge color={REQUEST_STATUS_COLORS[req.status] || 'gray'} size="sm">{req.status}</Badge>
//                                             <Badge color={URGENCY_COLORS[req.urgency] || 'gray'} size="sm">{req.urgency}</Badge>
//                                         </div>
//                                         <div className="flex items-center gap-2 text-xs text-gray-400">
//                                             <span>{req.requested_by_name}</span>
//                                             <span>•</span>
//                                             <span>{req.requested_date ? format(new Date(req.requested_date), 'MMM d, h:mm a') : '—'}</span>
//                                         </div>
//                                     </div>

//                                     {/* Purpose - Compact */}
//                                     {req.purpose && (
//                                         <p className="text-xs text-gray-600 mb-3 italic bg-gray-50 px-2 py-1 rounded">{req.purpose}</p>
//                                     )}

//                                     {/* Items - Simple Table */}
//                                     <div className="mb-3">
//                                         {/* Column Headers */}
//                                         <div className="grid grid-cols-3 gap-3 px-2 py-2 text-xs font-bold text-gray-600 border-b border-gray-200 mb-1">
//                                             <div>Material</div>
//                                             <div className="text-right">Qty Needed</div>
//                                             <div className="text-right">In Stock</div>
//                                         </div>

//                                         {/* Items */}
//                                         <div className="space-y-1">
//                                             {req.items?.map(item => {
//                                                 // For approved/issued requests, show real-time stock
//                                                 const currentMaterial = req.status !== 'Pending' ?
//                                                     materials.find(m => m.id === item.material) : null;
//                                                 const realStock = currentMaterial?.current_stock ?? item.current_stock;
//                                                 const sufficient = realStock >= item.quantity_needed;

//                                                 return (
//                                                     <div key={item.id} className="grid grid-cols-3 gap-3 text-xs py-1.5 px-2 hover:bg-gray-50">
//                                                         <p className="font-medium text-gray-800 break-words">
//                                                             {item.material_name}
//                                                         </p>
//                                                         <div className="text-right text-gray-600">{item.quantity_needed} {item.material_unit}</div>
//                                                         <div className={`text-right font-semibold ${sufficient ? 'text-green-600' : 'text-red-500'}`}>
//                                                             {realStock ?? '—'} {item.material_unit}
//                                                         </div>
//                                                     </div>
//                                                 );
//                                             })}
//                                         </div>
//                                     </div>

//                                     {/* Action buttons - Compact */}
//                                     <div className="flex items-center justify-between pt-3 border-t border-gray-100">
//                                         <div className="flex gap-2">
//                                             {canApprove && req.status === 'Pending' && (
//                                                 <>
//                                                     <button onClick={() => handleApprove(req.id, 'approve')}
//                                                         className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded">
//                                                         ✓ Approve
//                                                     </button>
//                                                     <button onClick={() => handleApprove(req.id, 'reject')}
//                                                         className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-bold rounded border border-red-200">
//                                                         ✕ Reject
//                                                     </button>
//                                                 </>
//                                             )}
//                                             {canApprove && req.status === 'Approved' && (
//                                                 <button onClick={() => handleIssue(req.id)}
//                                                     className="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold rounded">
//                                                     📤 Issue
//                                                 </button>
//                                             )}
//                                             {req.status === 'Pending' && (
//                                                 <button onClick={() => handleCancelRequest(req.id)}
//                                                     className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 text-xs font-semibold rounded">
//                                                     Cancel
//                                                 </button>
//                                             )}
//                                         </div>

//                                         {/* Admin notes - Compact */}
//                                         {req.admin_notes && (
//                                             <p className="text-xs text-gray-500 flex-1 ml-4 italic">
//                                                 <span className="font-semibold">Note:</span> {req.admin_notes}
//                                             </p>
//                                         )}
//                                     </div>
//                                 </div>
//                             ))}
//                         </div>
//                     )}
//                 </div>
//             )}

//             {/* Modals */}
//             <Modal isOpen={modal === 'boq'} onClose={() => { setModal(null); setSelectedBOQ(null); }}
//                 title={selectedBOQ ? 'Edit BOQ Item' : 'Add BOQ Item'} size="lg">
//                 <BOQItemForm
//                     projectId={id}
//                     item={selectedBOQ}
//                     materials={materials}
//                     onClose={() => { setModal(null); setSelectedBOQ(null); }}
//                     onSuccess={() => { refresh(); setModal(null); setSelectedBOQ(null); }}
//                 />
//             </Modal>

//             <Modal isOpen={modal === 'request'} onClose={() => setModal(null)}
//                 title="New Material Request" size="lg">
//                 <MaterialRequestForm
//                     projectId={id}
//                     materials={materials}
//                     onClose={() => setModal(null)}
//                     onSuccess={() => { refresh(); setModal(null); setActiveTab('requests'); }}
//                 />
//             </Modal>

//             <ConfirmDialog
//                 isOpen={!!deleteBOQ}
//                 onClose={() => setDeleteBOQ(null)}
//                 onConfirm={handleDeleteBOQ}
//                 title="Remove BOQ Item?"
//                 message={`"${deleteBOQ?.material_name}" will be removed from the Bill of Quantities.`}
//                 confirmLabel="Remove"
//                 confirmColor="red"
//             />

//             {/* Phase Request Confirmation */}
//             {phaseRequestConfirm && (
//                 <Modal isOpen={!!phaseRequestConfirm} onClose={() => setPhaseRequestConfirm(null)} title={`Request Materials for ${phaseRequestConfirm} Phase`} size="lg">
//                     <div className="space-y-4">
//                         <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
//                             <p className="text-sm text-blue-800 font-medium mb-2">
//                                 This will create a material request with the following items:
//                             </p>
//                             <div className="space-y-2 max-h-60 overflow-y-auto">
//                                 {project.boq_items?.filter(item => item.phase === phaseRequestConfirm).map(item => (
//                                     <div key={item.id} className="flex items-center justify-between bg-white rounded border p-3">
//                                         <div className="flex-1">
//                                             <p className="font-medium text-gray-800 text-sm">{item.material_name}</p>
//                                             {item.sku && <p className="text-xs text-gray-500 font-mono">{item.sku}</p>}
//                                             {item.notes && <p className="text-xs text-gray-600 mt-1">{item.notes}</p>}
//                                         </div>
//                                         <div className="text-right ml-4">
//                                             <p className="font-semibold text-gray-800">{item.quantity_needed} {item.material_unit}</p>
//                                             <p className="text-xs text-gray-500">₱{fmt(item.unit_cost)} each</p>
//                                         </div>
//                                     </div>
//                                 ))}
//                             </div>
//                             <div className="mt-4 pt-3 border-t border-blue-200">
//                                 <p className="text-sm text-blue-800">
//                                     <strong>Total items:</strong> {project.boq_items?.filter(item => item.phase === phaseRequestConfirm).length}
//                                 </p>
//                             </div>
//                         </div>

//                         <div className="flex gap-3 pt-2">
//                             <button
//                                 onClick={() => handleCreatePhaseRequest(phaseRequestConfirm)}
//                                 className="flex-1 px-6 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg transition-colors">
//                                 Create Material Request
//                             </button>
//                             <button
//                                 onClick={() => setPhaseRequestConfirm(null)}
//                                 className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg">
//                                 Cancel
//                             </button>
//                         </div>
//                     </div>
//                 </Modal>
//             )}
//         </div>
//     );
// }

// src/pages/architecture/ProjectDetailPage.jsx

// src/pages/architecture/ProjectDetailPage.jsx

import { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import useAuthStore from '../../store/authStore';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import ConfirmDialog from '../../components/ui/ConfirmDialog';
import EmptyState from '../../components/ui/EmptyState';
import ExpandableText from '../../components/ui/ExpandableText';

const fmt = (n) => Number(n).toLocaleString('en-PH', { minimumFractionDigits: 2 });

const STATUS_COLORS = { Planning: 'blue', Active: 'green', 'On Hold': 'yellow', Completed: 'gray', Cancelled: 'red' };
const STATUS_DOT = { Planning: '#3b82f6', Active: '#22c55e', 'On Hold': '#eab308', Completed: '#9ca3af', Cancelled: '#ef4444' };
const PHASES = ['Site Preparation', 'Foundation', 'Structural', 'Masonry', 'Roofing', 'Finishing', 'Electrical', 'Plumbing', 'Other'];

// ── Shared Styles ─────────────────────────────────────────

const inputCls = `
  w-full bg-white border border-[#E8E2D9] rounded-lg px-3 py-2.5 text-sm text-[#2C2416]
  placeholder:text-[#C0B5A8] focus:outline-none focus:border-[#C9A84C] focus:ring-2 focus:ring-[#C9A84C]/20
  transition-all duration-150
`;

const labelCls = `block text-[10px] font-bold text-[#8A7D6B] mb-1.5 uppercase tracking-widest`;

// ── BOQ Item Form ─────────────────────────────────────────

function BOQItemForm({ projectId, item, materials, onClose, onSuccess }) {
    const isEdit = !!item;
    const [form, setForm] = useState({
        material: item?.material || '',
        phase: item?.phase || 'Other',
        quantity_needed: item?.quantity_needed || '',
        unit_cost: item?.unit_cost || '',
        notes: item?.notes || '',
    });
    const [loading, setLoading] = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const handleMaterialChange = (matId) => {
        const mat = materials.find(m => m.id === Number(matId));
        set('material', matId);
        if (mat && !isEdit) set('unit_cost', mat.current_cost || '');
    };

    const estimated = (Number(form.quantity_needed) || 0) * (Number(form.unit_cost) || 0);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        try {
            if (isEdit) {
                await api.patch(`/boq/${item.id}/`, form);
                toast.success('BOQ item updated.');
            } else {
                await api.post(`/projects/${projectId}/boq/`, form);
                toast.success('BOQ item added.');
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to save BOQ item.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                    <label className={labelCls}>Material <span className="text-red-400">*</span></label>
                    <select className={inputCls} value={form.material}
                        onChange={e => handleMaterialChange(e.target.value)} required>
                        <option value="">— Select Material —</option>
                        {materials.map(m => (
                            <option key={m.id} value={m.id}>
                                {m.name.length > 67 ? m.name.slice(0, 67) + '…' : m.name} ({m.unit})
                                {m.current_stock != null ? ` — Stock: ${m.current_stock}` : ''}
                            </option>
                        ))}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Phase</label>
                    <select className={inputCls} value={form.phase}
                        onChange={e => set('phase', e.target.value)}>
                        {PHASES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                </div>
                <div>
                    <label className={labelCls}>Quantity <span className="text-red-400">*</span></label>
                    <input type="number" step="0.01" min="0.01" className={inputCls}
                        value={form.quantity_needed}
                        onChange={e => set('quantity_needed', e.target.value)} required />
                </div>
                <div>
                    <label className={labelCls}>Unit Cost (₱) <span className="text-red-400">*</span></label>
                    <input type="number" step="0.01" min="0" className={inputCls}
                        value={form.unit_cost}
                        onChange={e => set('unit_cost', e.target.value)} required />
                </div>
                <div className="sm:col-span-2">
                    <div className="flex items-center justify-between px-5 py-4 bg-[#FBF5E6] border border-[#E8D5A3] rounded-xl">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-widest text-[#9C7B2E]">Estimated Cost</p>
                            <p className="text-[10px] text-[#B09050] mt-0.5">Qty × Unit Cost</p>
                        </div>
                        <p className="text-2xl font-bold text-[#7A5C1E] tabular-nums">₱{fmt(estimated)}</p>
                    </div>
                </div>
                <div className="sm:col-span-2">
                    <label className={labelCls}>Notes</label>
                    <textarea className={inputCls} rows={2} value={form.notes}
                        onChange={e => set('notes', e.target.value)}
                        placeholder="Specifications, alternatives, conditions..." />
                </div>
            </div>
            <div className="flex gap-3 pt-1">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-[#C9A84C] hover:bg-[#B5943C] text-white font-bold text-sm rounded-lg disabled:opacity-50 transition-colors">
                    {loading ? 'Saving...' : (isEdit ? 'Update Item' : 'Add to BOQ')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-[#F3EEE6] hover:bg-[#EAE3D8] text-[#6B5E4E] font-semibold text-sm rounded-lg transition-colors">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Material Request Form ─────────────────────────────────

function MaterialRequestForm({ projectId, materials, onClose, onSuccess }) {
    const [form, setForm] = useState({ urgency: 'Normal', purpose: '' });
    const [items, setItems] = useState([{ material: '', quantity_needed: '', notes: '' }]);
    const [loading, setLoading] = useState(false);
    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const addItem = () => setItems(p => [...p, { material: '', quantity_needed: '', notes: '' }]);
    const removeItem = (i) => setItems(p => p.filter((_, idx) => idx !== i));
    const updateItem = (i, k, v) => setItems(p => p.map((item, idx) => idx === i ? { ...item, [k]: v } : item));

    const handleSubmit = async (e) => {
        e.preventDefault();
        const validItems = items.filter(i => i.material && i.quantity_needed);
        if (!validItems.length) { toast.error('Add at least one item.'); return; }
        setLoading(true);
        try {
            await api.post('/material-requests/create/', {
                project: projectId,
                urgency: form.urgency,
                purpose: form.purpose,
                items: validItems.map(i => ({
                    material: Number(i.material),
                    quantity_needed: Number(i.quantity_needed),
                    notes: i.notes,
                })),
            });
            toast.success('Material request submitted.');
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to submit request.');
            }
        } finally {
            setLoading(false);
        }
    };

    const URGENCY_CONFIG = {
        Low: { bg: 'bg-gray-100', text: 'text-gray-600', dot: '#9ca3af' },
        Normal: { bg: 'bg-blue-50', text: 'text-blue-700', dot: '#3b82f6' },
        High: { bg: 'bg-amber-50', text: 'text-amber-700', dot: '#f59e0b' },
        Critical: { bg: 'bg-red-50', text: 'text-red-700', dot: '#ef4444' },
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div>
                <label className={labelCls}>Urgency Level</label>
                <div className="grid grid-cols-4 gap-2">
                    {['Low', 'Normal', 'High', 'Critical'].map(u => {
                        const cfg = URGENCY_CONFIG[u];
                        const active = form.urgency === u;
                        return (
                            <button key={u} type="button" onClick={() => set('urgency', u)}
                                className={`py-2.5 rounded-lg text-xs font-bold border-2 transition-all ${
                                    active
                                        ? `${cfg.bg} ${cfg.text} border-current`
                                        : 'bg-white text-[#8A7D6B] border-[#E8E2D9] hover:border-[#C9B99A]'
                                }`}>
                                <span className="inline-block w-1.5 h-1.5 rounded-full mr-1.5 mb-0.5"
                                    style={{ background: active ? cfg.dot : '#C9B99A', display: 'inline-block' }} />
                                {u}
                            </button>
                        );
                    })}
                </div>
            </div>

            <div>
                <label className={labelCls}>Purpose / Reason</label>
                <textarea className={inputCls} rows={2} value={form.purpose}
                    onChange={e => set('purpose', e.target.value)}
                    placeholder="What are these materials needed for?" />
            </div>

            <div>
                <div className="flex items-center justify-between mb-2">
                    <label className={labelCls + ' mb-0'}>Materials Needed</label>
                    <button type="button" onClick={addItem}
                        className="flex items-center gap-1.5 text-xs font-bold text-[#7A5C1E] bg-[#FBF5E6] hover:bg-[#F5EBD5] px-3 py-1.5 rounded-lg border border-[#E8D5A3] transition-colors">
                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                            <path d="M12 4v16m8-8H4" />
                        </svg>
                        Add Row
                    </button>
                </div>
                <div className="border border-[#E8E2D9] rounded-xl overflow-hidden">
                    <div className="grid grid-cols-12 gap-2 px-4 py-2.5 bg-[#F9F7F4] border-b border-[#E8E2D9]">
                        <div className="col-span-7 text-[10px] font-bold text-[#8A7D6B] uppercase tracking-wider">Material</div>
                        <div className="col-span-4 text-[10px] font-bold text-[#8A7D6B] uppercase tracking-wider">Quantity</div>
                        <div className="col-span-1" />
                    </div>
                    <div className="divide-y divide-[#F0EBE1]">
                        {items.map((item, i) => (
                            <div key={i} className="grid grid-cols-12 gap-2 items-center px-4 py-3 bg-white hover:bg-[#FDFAF6] transition-colors">
                                <div className="col-span-7">
                                    <select className={inputCls + ' text-sm py-2'} value={item.material}
                                        onChange={e => updateItem(i, 'material', e.target.value)} required>
                                        <option value="">— Select —</option>
                                        {materials.map(m => (
                                            <option key={m.id} value={m.id}>{m.name} ({m.unit})</option>
                                        ))}
                                    </select>
                                </div>
                                <div className="col-span-4">
                                    <input type="number" step="0.01" min="0.01" className={inputCls + ' text-sm py-2'}
                                        value={item.quantity_needed}
                                        onChange={e => updateItem(i, 'quantity_needed', e.target.value)} required />
                                </div>
                                <div className="col-span-1 flex justify-center">
                                    {items.length > 1 && (
                                        <button type="button" onClick={() => removeItem(i)}
                                            className="w-7 h-7 flex items-center justify-center text-[#C0B5A8] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                            <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                                <path d="M6 18L18 6M6 6l12 12" />
                                            </svg>
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="flex gap-3 pt-1">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-[#C9A84C] hover:bg-[#B5943C] text-white font-bold text-sm rounded-lg disabled:opacity-50 transition-colors">
                    {loading ? 'Submitting...' : 'Submit Request'}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-[#F3EEE6] hover:bg-[#EAE3D8] text-[#6B5E4E] font-semibold text-sm rounded-lg transition-colors">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Phase Tag Component ───────────────────────────────────

function PhaseTag({ phase, active, count, onClick }) {
    return (
        <button onClick={onClick}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                active
                    ? 'bg-[#C9A84C] text-white shadow-sm border border-[#B5943C]'
                    : 'bg-white border border-[#E8E2D9] text-[#6B5E4E] hover:border-[#C9B99A] hover:bg-[#FDFAF6]'
            }`}>
            {phase}
            {count !== undefined && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md ${
                    active ? 'bg-white/25 text-white' : 'bg-[#F3EEE6] text-[#8A7D6B]'
                }`}>{count}</span>
            )}
        </button>
    );
}

// ── Status Pill ───────────────────────────────────────────

function StatusPill({ status }) {
    const configs = {
        Planning: 'bg-blue-50 text-blue-700 border-blue-200',
        Active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
        'On Hold': 'bg-amber-50 text-amber-700 border-amber-200',
        Completed: 'bg-gray-100 text-gray-600 border-gray-200',
        Cancelled: 'bg-red-50 text-red-600 border-red-200',
    };
    return (
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full border ${configs[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: STATUS_DOT[status] || '#9ca3af' }} />
            {status}
        </span>
    );
}

// ── Request Status Badge ──────────────────────────────────

function RequestStatusBadge({ status }) {
    const configs = {
        Pending: 'bg-amber-50 text-amber-800 border-amber-200',
        Approved: 'bg-blue-50 text-blue-800 border-blue-200',
        Rejected: 'bg-red-50 text-red-700 border-red-200',
        Issued: 'bg-emerald-50 text-emerald-800 border-emerald-200',
        Cancelled: 'bg-gray-100 text-gray-600 border-gray-200',
    };
    return (
        <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${configs[status] || 'bg-gray-100 text-gray-600 border-gray-200'}`}>
            {status}
        </span>
    );
}

// ── Urgency Badge ─────────────────────────────────────────

function UrgencyBadge({ urgency }) {
    const configs = {
        Low: 'text-gray-500',
        Normal: 'text-blue-600',
        High: 'text-amber-600',
        Critical: 'text-red-600',
    };
    const dots = { Low: '#9ca3af', Normal: '#3b82f6', High: '#f59e0b', Critical: '#ef4444' };
    return (
        <span className={`inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider ${configs[urgency] || 'text-gray-500'}`}>
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: dots[urgency] || '#9ca3af' }} />
            {urgency}
        </span>
    );
}

// ── BOQ Phase Section ─────────────────────────────────────

function BOQPhaseSection({ phase, canEdit, onEditItem, onDeleteItem, onRequestPhase }) {
    const [collapsed, setCollapsed] = useState(false);
    return (
        <div className="border border-[#E8E2D9] rounded-xl overflow-hidden bg-white shadow-sm">
            {/* Phase header */}
            <div className="flex items-center justify-between px-5 py-3 bg-[#F9F7F4] border-b border-[#E8E2D9]">
                <button onClick={() => setCollapsed(c => !c)}
                    className="flex items-center gap-2.5 group">
                    <svg className={`w-3.5 h-3.5 text-[#B0A898] transition-transform ${collapsed ? '-rotate-90' : ''}`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path d="M19 9l-7 7-7-7" />
                    </svg>
                    <span className="text-xs font-bold text-[#4A3F33] uppercase tracking-widest group-hover:text-[#7A5C1E] transition-colors">
                        {phase.phase}
                    </span>
                    <span className="text-[10px] font-semibold text-[#8A7D6B] bg-[#EDE8E0] px-2 py-0.5 rounded-full">
                        {phase.items.length} item{phase.items.length !== 1 ? 's' : ''}
                    </span>
                </button>
                <div className="flex items-center gap-3">
                    {canEdit && phase.items.length > 0 && (
                        <button onClick={() => onRequestPhase(phase.phase)}
                            className="flex items-center gap-1.5 text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 px-2.5 py-1.5 rounded-lg border border-blue-200 transition-colors uppercase tracking-wide">
                            <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                            </svg>
                            Request Phase
                        </button>
                    )}
                    <div className="text-right">
                        <p className="text-[10px] text-[#8A7D6B] font-semibold uppercase tracking-wider">Subtotal</p>
                        <p className="text-sm font-bold text-[#4A3F33] tabular-nums">₱{fmt(phase.phase_total)}</p>
                    </div>
                </div>
            </div>

            {!collapsed && (
                <div className="divide-y divide-[#F5F1EB]">
                    {phase.items.map((item) => (
                        <div key={item.id}
                            className="grid items-center px-5 py-3.5 bg-white hover:bg-[#FDFAF6] transition-colors"
                            style={{ gridTemplateColumns: canEdit ? '1fr 100px 100px 120px 64px' : '1fr 100px 100px 120px' }}>
                            <div>
                                <p className="text-sm font-semibold text-[#2C1F0A] leading-tight">{item.material_name}</p>
                                {item.sku && <p className="text-[10px] font-mono text-[#B0A898] mt-0.5">{item.sku}</p>}
                                {item.notes && <p className="text-[10px] text-[#8A7D6B] mt-1 italic">{item.notes}</p>}
                            </div>
                            <div className="text-right">
                                <p className="text-xs font-semibold text-[#4A3F33] tabular-nums">{item.quantity_needed}</p>
                                <p className="text-[10px] text-[#B0A898]">{item.material_unit}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-[10px] text-[#8A7D6B] mb-0.5">Unit cost</p>
                                <p className="text-xs font-semibold text-[#4A3F33] tabular-nums">₱{fmt(item.unit_cost)}</p>
                            </div>
                            <div className="text-right">
                                <p className="text-sm font-bold text-[#2C1F0A] tabular-nums">₱{fmt(item.estimated_cost)}</p>
                            </div>
                            {canEdit && (
                                <div className="flex items-center justify-end gap-1">
                                    <button onClick={() => onEditItem(item)}
                                        className="w-7 h-7 flex items-center justify-center text-[#B0A898] hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors">
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                        </svg>
                                    </button>
                                    <button onClick={() => onDeleteItem(item)}
                                        className="w-7 h-7 flex items-center justify-center text-[#B0A898] hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors">
                                        <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                        </svg>
                                    </button>
                                </div>
                            )}
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function ProjectDetailPage() {
    const { id } = useParams();
    const isRole = useAuthStore(s => s.isRole);
    const canEdit = isRole('Admin', 'Architect');
    const canApprove = isRole('Admin', 'Warehouse');
    const qc = useQueryClient();

    const [activeTab, setActiveTab] = useState('boq');
    const [modal, setModal] = useState(null);
    const [selectedBOQ, setSelectedBOQ] = useState(null);
    const [deleteBOQ, setDeleteBOQ] = useState(null);
    const [phaseRequestConfirm, setPhaseRequestConfirm] = useState(null);
    const [phaseFilter, setPhaseFilter] = useState('');

    const { data: project, isLoading: projLoading } = useQuery({
        queryKey: ['project', id],
        queryFn: () => api.get(`/projects/${id}/`).then(r => r.data),
    });

    const { data: boqSummary } = useQuery({
        queryKey: ['boq-summary', id],
        queryFn: () => api.get(`/projects/${id}/boq/summary/`).then(r => r.data),
        enabled: activeTab === 'boq',
    });

    const { data: requests, isLoading: reqLoading } = useQuery({
        queryKey: ['material-requests', id],
        queryFn: () => api.get('/material-requests/', { params: { project: id } }).then(r => r.data?.results || r.data || []),
        enabled: activeTab === 'requests',
    });

    const { data: materialsData } = useQuery({
        queryKey: ['materials-active'],
        queryFn: () => api.get('/materials/?active=true').then(r => r.data?.results || r.data || []),
    });
    const materials = materialsData || [];

    const refresh = () => {
        qc.invalidateQueries(['project', id]);
        qc.invalidateQueries(['boq-summary', id]);
        qc.invalidateQueries(['material-requests', id]);
    };

    const handleDeleteBOQ = async () => {
        try {
            await api.delete(`/boq/${deleteBOQ.id}/`);
            toast.success('BOQ item removed.');
            refresh();
            setDeleteBOQ(null);
        } catch { toast.error('Failed to delete BOQ item.'); }
    };

    const handleApprove = async (reqId, action) => {
        try {
            await api.post(`/material-requests/${reqId}/approve/`, { action });
            toast.success(`Request ${action === 'approve' ? 'approved' : 'rejected'}.`);
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Action failed.');
        }
    };

    const handleIssue = async (reqId) => {
        try {
            await api.post(`/material-requests/${reqId}/issue/`);
            toast.success('Materials issued. Stock deducted.');
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to issue materials.');
        }
    };

    const handleCancelRequest = async (reqId) => {
        try {
            await api.post(`/material-requests/${reqId}/cancel/`);
            toast.success('Request cancelled.');
            refresh();
        } catch (err) {
            toast.error(err.response?.data?.error || 'Failed to cancel.');
        }
    };

    const handleCreatePhaseRequest = async (phaseName) => {
        try {
            const phaseItems = project.boq_items?.filter(item => item.phase === phaseName) || [];
            if (phaseItems.length === 0) { toast.error('No items found for this phase.'); return; }
            const requestItems = phaseItems.map(item => ({
                material: item.material,
                quantity_needed: item.quantity_needed,
                notes: `BOQ: ${item.notes || ''}`.trim(),
            }));
            await api.post('/material-requests/create/', {
                project: id,
                urgency: 'Normal',
                purpose: `Material request for ${phaseName} phase`,
                items: requestItems,
            });
            toast.success(`Material request created for ${phaseName} phase with ${requestItems.length} item${requestItems.length !== 1 ? 's' : ''}.`);
            setPhaseRequestConfirm(null);
            refresh();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, v]) =>
                    toast.error(`${k}: ${Array.isArray(v) ? v[0] : v}`)
                );
            } else {
                toast.error('Failed to create material request.');
            }
        }
    };

    // ── Loading / Not Found ───────────────────────────────

    if (projLoading) {
        return (
            <div className="flex items-center justify-center py-32">
                <div className="text-center">
                    <div className="w-8 h-8 border-2 border-[#C9A84C] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-sm text-[#8A7D6B]">Loading project...</p>
                </div>
            </div>
        );
    }
    if (!project) {
        return (
            <div className="text-center py-32">
                <p className="text-4xl mb-3">🏗️</p>
                <p className="text-[#4A3F33] font-semibold">Project not found.</p>
            </div>
        );
    }

    const filteredBOQPhases = boqSummary?.phases?.filter(phase =>
        !phaseFilter || phase.phase === phaseFilter
    ) || [];

    // ── Render ────────────────────────────────────────────

    return (
        <div className="max-w-6xl space-y-6">

            {/* Breadcrumb */}
            <nav className="flex items-center gap-2 text-xs">
                <Link to="/projects" className="text-[#B0A898] hover:text-[#C9A84C] font-medium transition-colors">
                    Projects
                </Link>
                <svg className="w-3 h-3 text-[#D3CAC0]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path d="M9 5l7 7-7 7" />
                </svg>
                <span className="text-[#6B5E4E] font-semibold">{project.project_code}</span>
            </nav>

            {/* ── Project Header Card ── */}
            <div className="bg-white border border-[#E8E2D9] rounded-2xl overflow-hidden shadow-sm">

                {/* Top bar — light warm tone instead of dark */}
                <div className="bg-[#FBF5E6] border-b border-[#E8D5A3] px-6 py-5">
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                        <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-3 mb-3 flex-wrap">
                                <span className="font-mono text-[10px] bg-[#C9A84C]/15 text-[#7A5C1E] px-2.5 py-1 rounded-md font-bold tracking-widest border border-[#C9A84C]/30">
                                    {project.project_code}
                                </span>
                                <StatusPill status={project.status} />
                                <span className="text-[10px] font-semibold text-[#9C8B78] uppercase tracking-wider">
                                    {project.project_type}
                                </span>
                            </div>
                            <h1 className="text-2xl font-bold text-[#2C1F0A] leading-tight mb-2">{project.project_name}</h1>
                            <div className="flex items-center gap-4 flex-wrap">
                                <p className="text-sm text-[#8A7D6B]">
                                    Client: <span className="text-[#4A3F33] font-semibold">{project.client_name}</span>
                                </p>
                                {project.location && (
                                    <p className="text-xs text-[#8A7D6B] flex items-center gap-1">
                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                            <path d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                        {project.location}
                                    </p>
                                )}
                            </div>
                            {project.description && (
                                <p className="text-xs text-[#6B5E4E] mt-3 leading-relaxed max-w-xl">
                                    <ExpandableText text={project.description} maxLength={160} />
                                </p>
                            )}
                        </div>

                        {/* Stat cluster */}
                        <div className="grid grid-cols-3 gap-3 flex-shrink-0">
                            <div className="text-center px-4 py-3 rounded-xl bg-white border border-[#E8E2D9]">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-[#8A7D6B] mb-1">BOQ Items</p>
                                <p className="text-2xl font-bold text-[#2C1F0A]">{project.boq_items?.length || 0}</p>
                            </div>
                            <div className="text-center px-4 py-3 rounded-xl bg-[#FBF5E6] border border-[#E8D5A3]">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-[#9C7B2E] mb-1">Estimated</p>
                                <p className="text-sm font-bold text-[#7A5C1E] tabular-nums">₱{fmt(project.boq_total)}</p>
                            </div>
                            <div className="text-center px-4 py-3 rounded-xl bg-orange-50 border border-orange-200">
                                <p className="text-[10px] font-bold uppercase tracking-widest text-orange-500 mb-1">Pending</p>
                                <p className="text-2xl font-bold text-orange-600">{project.pending_requests || 0}</p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Meta row */}
                <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-[#F0EBE1]">
                    {[
                        { label: 'Start Date', value: project.start_date ? format(new Date(project.start_date), 'MMM d, yyyy') : '—' },
                        { label: 'Target End', value: project.target_end_date ? format(new Date(project.target_end_date), 'MMM d, yyyy') : '—' },
                        { label: 'Budget', value: project.budget ? `₱${fmt(project.budget)}` : '—' },
                        { label: 'Created By', value: project.created_by_name || '—' },
                    ].map(({ label, value }) => (
                        <div key={label} className="px-5 py-4">
                            <p className="text-[10px] font-bold uppercase tracking-widest text-[#B0A898] mb-1">{label}</p>
                            <p className="text-sm font-semibold text-[#2C1F0A]">{value}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* ── Tab Bar ── */}
            <div className="flex items-center gap-1 p-1 bg-[#F3EEE6] rounded-xl border border-[#E8E2D9] w-fit">
                {[
                    { value: 'boq', label: 'Bill of Quantities', icon: (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                        </svg>
                    )},
                    { value: 'requests', label: 'Material Requests', icon: (
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                        </svg>
                    )},
                ].map(tab => (
                    <button key={tab.value} onClick={() => setActiveTab(tab.value)}
                        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-semibold transition-all ${
                            activeTab === tab.value
                                ? 'bg-white text-[#7A5C1E] shadow-sm border border-[#E8D5A3]'
                                : 'text-[#8A7D6B] hover:text-[#4A3F33]'
                        }`}>
                        {tab.icon}
                        {tab.label}
                    </button>
                ))}
            </div>

            {/* ══ BOQ Tab ══════════════════════════════════ */}
            {activeTab === 'boq' && (
                <div className="space-y-4">

                    {/* Toolbar */}
                    <div className="flex items-start justify-between gap-4 flex-wrap">
                        <div className="flex flex-wrap gap-2">
                            <PhaseTag
                                phase="All Phases"
                                active={!phaseFilter}
                                onClick={() => setPhaseFilter('')}
                            />
                            {PHASES.map(ph => {
                                const count = project.boq_items?.filter(i => i.phase === ph).length || 0;
                                if (!count) return null;
                                return (
                                    <PhaseTag key={ph} phase={ph} active={phaseFilter === ph}
                                        count={count} onClick={() => setPhaseFilter(ph)} />
                                );
                            })}
                        </div>
                        {canEdit && (
                            <button onClick={() => { setSelectedBOQ(null); setModal('boq'); }}
                                className="flex items-center gap-2 bg-[#C9A84C] hover:bg-[#B5943C] text-white font-bold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                    <path d="M12 4v16m8-8H4" />
                                </svg>
                                Add BOQ Item
                            </button>
                        )}
                    </div>

                    {/* BOQ Summary */}
                    {boqSummary && (
                        <>
                            {/* Grand total bar */}
                            <div className="flex items-center justify-between px-5 py-4 bg-[#FBF5E6] border border-[#E8D5A3] rounded-xl">
                                <div className="flex items-center gap-3">
                                    <div className="w-8 h-8 rounded-lg bg-[#C9A84C]/20 flex items-center justify-center">
                                        <svg className="w-4 h-4 text-[#9C7B2E]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                            <path d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <p className="text-[10px] font-bold uppercase tracking-widest text-[#9C7B2E]">Grand Total</p>
                                        <p className="text-[10px] text-[#B09050]">All phases combined</p>
                                    </div>
                                </div>
                                <p className="text-2xl font-bold text-[#7A5C1E] tabular-nums">₱{fmt(boqSummary.grand_total)}</p>
                            </div>

                            {/* Phase sections */}
                            {filteredBOQPhases.length === 0 ? (
                                <div className="bg-white border border-[#E8E2D9] rounded-2xl py-16 text-center">
                                    <p className="text-3xl mb-3">📋</p>
                                    <p className="text-[#4A3F33] font-semibold mb-1">No BOQ items yet</p>
                                    <p className="text-sm text-[#8A7D6B]">Start building your bill of quantities.</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {filteredBOQPhases.map(phase => (
                                        <BOQPhaseSection
                                            key={phase.phase}
                                            phase={phase}
                                            canEdit={canEdit}
                                            project={project}
                                            onEditItem={(item) => {
                                                const boqItem = project.boq_items?.find(b => b.id === item.id);
                                                setSelectedBOQ(boqItem);
                                                setModal('boq');
                                            }}
                                            onDeleteItem={(item) => setDeleteBOQ(item)}
                                            onRequestPhase={(phaseName) => setPhaseRequestConfirm(phaseName)}
                                        />
                                    ))}
                                </div>
                            )}
                        </>
                    )}

                    {/* Request all CTA */}
                    {canEdit && (project.boq_items?.length || 0) > 0 && (
                        <button onClick={() => setModal('request')}
                            className="w-full flex items-center justify-center gap-2.5 py-3.5 bg-white hover:bg-[#FDFAF6] text-[#4A3F33] border border-[#E8E2D9] hover:border-[#C9B99A] font-semibold text-sm rounded-xl transition-all group">
                            <svg className="w-4 h-4 text-[#C9A84C] group-hover:scale-110 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                <path d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                            </svg>
                            Create Custom Material Request
                        </button>
                    )}
                </div>
            )}

            {/* ══ Material Requests Tab ════════════════════ */}
            {activeTab === 'requests' && (
                <div className="space-y-4">
                    <div className="flex items-center justify-between">
                        <div>
                            <h2 className="text-base font-bold text-[#2C1F0A]">Material Requests</h2>
                            <p className="text-xs text-[#8A7D6B] mt-0.5">Track and manage warehouse requests for this project</p>
                        </div>
                        {canEdit && (
                            <button onClick={() => setModal('request')}
                                className="flex items-center gap-2 bg-[#C9A84C] hover:bg-[#B5943C] text-white font-bold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm">
                                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                                    <path d="M12 4v16m8-8H4" />
                                </svg>
                                New Request
                            </button>
                        )}
                    </div>

                    {reqLoading ? (
                        <div className="bg-white border border-[#E8E2D9] rounded-2xl flex items-center justify-center py-16">
                            <div className="text-center">
                                <div className="w-6 h-6 border-2 border-[#C9A84C] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                                <p className="text-sm text-[#8A7D6B]">Loading requests...</p>
                            </div>
                        </div>
                    ) : !requests?.length ? (
                        <div className="bg-white border border-[#E8E2D9] rounded-2xl py-16 text-center">
                            <p className="text-3xl mb-3">📦</p>
                            <p className="text-[#4A3F33] font-semibold mb-1">No material requests yet</p>
                            <p className="text-sm text-[#8A7D6B] mb-4">Submit a request when you need items from the warehouse.</p>
                            {canEdit && (
                                <button onClick={() => setModal('request')}
                                    className="px-4 py-2 bg-[#C9A84C] text-white text-sm font-bold rounded-lg">
                                    New Request
                                </button>
                            )}
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {requests.map(req => (
                                <div key={req.id} className="bg-white border border-[#E8E2D9] rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">

                                    {/* Request header */}
                                    <div className="flex items-center justify-between px-5 py-4 bg-[#F9F7F4] border-b border-[#F0EBE1]">
                                        <div className="flex items-center gap-3 flex-wrap">
                                            <span className="text-sm font-bold text-[#2C1F0A] font-mono">#{req.id}</span>
                                            <RequestStatusBadge status={req.status} />
                                            <UrgencyBadge urgency={req.urgency} />
                                        </div>
                                        <div className="text-right">
                                            <p className="text-xs font-semibold text-[#4A3F33]">{req.requested_by_name}</p>
                                            <p className="text-[10px] text-[#B0A898] mt-0.5">
                                                {req.requested_date ? format(new Date(req.requested_date), 'MMM d, yyyy · h:mm a') : '—'}
                                            </p>
                                        </div>
                                    </div>

                                    {/* Purpose */}
                                    {req.purpose && (
                                        <div className="px-5 py-3 border-b border-[#F0EBE1] bg-white">
                                            <p className="text-xs text-[#6B5E4E] italic leading-relaxed">{req.purpose}</p>
                                        </div>
                                    )}

                                    {/* Items table */}
                                    <div className="px-5 py-3">
                                        <div className="grid grid-cols-3 gap-3 pb-2 mb-1 border-b border-[#F0EBE1]">
                                            <p className="text-[10px] font-bold text-[#B0A898] uppercase tracking-wider">Material</p>
                                            <p className="text-[10px] font-bold text-[#B0A898] uppercase tracking-wider text-right">Qty Needed</p>
                                            <p className="text-[10px] font-bold text-[#B0A898] uppercase tracking-wider text-right">In Stock</p>
                                        </div>
                                        <div className="space-y-0.5">
                                            {req.items?.map(item => {
                                                const currentMaterial = req.status !== 'Pending'
                                                    ? materials.find(m => m.id === item.material) : null;
                                                const realStock = currentMaterial?.current_stock ?? item.current_stock;
                                                const sufficient = realStock >= item.quantity_needed;

                                                return (
                                                    <div key={item.id} className="grid grid-cols-3 gap-3 py-2 px-2 -mx-2 rounded-lg hover:bg-[#FDFAF6] transition-colors">
                                                        <p className="text-sm font-semibold text-[#2C1F0A] leading-tight">{item.material_name}</p>
                                                        <p className="text-sm text-[#4A3F33] text-right tabular-nums">
                                                            {item.quantity_needed}
                                                            <span className="text-[10px] text-[#B0A898] ml-1">{item.material_unit}</span>
                                                        </p>
                                                        <p className={`text-sm font-bold text-right tabular-nums ${sufficient ? 'text-emerald-600' : 'text-red-500'}`}>
                                                            {realStock ?? '—'}
                                                            <span className="text-[10px] ml-1 font-normal" style={{ color: sufficient ? '#059669' : '#ef4444', opacity: 0.7 }}>
                                                                {item.material_unit}
                                                            </span>
                                                        </p>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </div>

                                    {/* Actions + notes */}
                                    <div className="flex items-center justify-between px-5 py-3.5 bg-[#F9F7F4] border-t border-[#F0EBE1]">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            {canApprove && req.status === 'Pending' && (
                                                <>
                                                    <button onClick={() => handleApprove(req.id, 'approve')}
                                                        className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg transition-colors">
                                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                            <path d="M5 13l4 4L19 7" />
                                                        </svg>
                                                        Approve
                                                    </button>
                                                    <button onClick={() => handleApprove(req.id, 'reject')}
                                                        className="flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-red-50 text-red-600 text-xs font-bold rounded-lg border border-red-200 transition-colors">
                                                        <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
                                                            <path d="M6 18L18 6M6 6l12 12" />
                                                        </svg>
                                                        Reject
                                                    </button>
                                                </>
                                            )}
                                            {canApprove && req.status === 'Approved' && (
                                                <button onClick={() => handleIssue(req.id)}
                                                    className="flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors">
                                                    <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                        <path d="M7 11l5-5m0 0l5 5m-5-5v12" />
                                                    </svg>
                                                    Issue Materials
                                                </button>
                                            )}
                                            {req.status === 'Pending' && (
                                                <button onClick={() => handleCancelRequest(req.id)}
                                                    className="px-3.5 py-2 bg-white hover:bg-[#F0EBE1] text-[#8A7D6B] text-xs font-semibold rounded-lg border border-[#E8E2D9] transition-colors">
                                                    Cancel
                                                </button>
                                            )}
                                        </div>
                                        {req.admin_notes && (
                                            <p className="text-[11px] text-[#6B5E4E] italic max-w-xs text-right leading-relaxed">
                                                <span className="font-bold not-italic">Note: </span>{req.admin_notes}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* ── Modals ── */}
            <Modal isOpen={modal === 'boq'} onClose={() => { setModal(null); setSelectedBOQ(null); }}
                title={selectedBOQ ? 'Edit BOQ Item' : 'Add BOQ Item'} size="lg">
                <BOQItemForm
                    projectId={id}
                    item={selectedBOQ}
                    materials={materials}
                    onClose={() => { setModal(null); setSelectedBOQ(null); }}
                    onSuccess={() => { refresh(); setModal(null); setSelectedBOQ(null); }}
                />
            </Modal>

            <Modal isOpen={modal === 'request'} onClose={() => setModal(null)}
                title="New Material Request" size="lg">
                <MaterialRequestForm
                    projectId={id}
                    materials={materials}
                    onClose={() => setModal(null)}
                    onSuccess={() => { refresh(); setModal(null); setActiveTab('requests'); }}
                />
            </Modal>

            <ConfirmDialog
                isOpen={!!deleteBOQ}
                onClose={() => setDeleteBOQ(null)}
                onConfirm={handleDeleteBOQ}
                title="Remove BOQ Item?"
                message={`"${deleteBOQ?.material_name}" will be removed from the Bill of Quantities.`}
                confirmLabel="Remove"
                confirmColor="red"
            />

            {/* Phase Request Confirm Modal */}
            {phaseRequestConfirm && (
                <Modal isOpen={!!phaseRequestConfirm} onClose={() => setPhaseRequestConfirm(null)}
                    title={`Request Materials — ${phaseRequestConfirm} Phase`} size="lg">
                    <div className="space-y-4">
                        <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
                            <p className="text-xs font-bold text-blue-700 uppercase tracking-wider mb-3">Items to be requested</p>
                            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                                {project.boq_items?.filter(item => item.phase === phaseRequestConfirm).map(item => (
                                    <div key={item.id} className="flex items-center justify-between bg-white rounded-lg border border-blue-100 px-4 py-3">
                                        <div className="flex-1 min-w-0 mr-4">
                                            <p className="text-sm font-semibold text-[#2C1F0A] truncate">{item.material_name}</p>
                                            {item.sku && <p className="text-[10px] font-mono text-[#B0A898]">{item.sku}</p>}
                                        </div>
                                        <div className="text-right flex-shrink-0">
                                            <p className="text-sm font-bold text-[#2C1F0A] tabular-nums">
                                                {item.quantity_needed} <span className="text-[10px] font-normal text-[#8A7D6B]">{item.material_unit}</span>
                                            </p>
                                            <p className="text-[10px] text-[#B0A898]">₱{fmt(item.unit_cost)}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-3 pt-3 border-t border-blue-200">
                                <p className="text-xs text-blue-700 font-semibold">
                                    {project.boq_items?.filter(item => item.phase === phaseRequestConfirm).length} items total
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-3">
                            <button onClick={() => handleCreatePhaseRequest(phaseRequestConfirm)}
                                className="flex-1 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-lg transition-colors">
                                Confirm & Create Request
                            </button>
                            <button onClick={() => setPhaseRequestConfirm(null)}
                                className="px-5 py-2.5 bg-[#F3EEE6] hover:bg-[#EAE3D8] text-[#6B5E4E] font-semibold text-sm rounded-lg transition-colors">
                                Cancel
                            </button>
                        </div>
                    </div>
                </Modal>
            )}
        </div>
    );
}