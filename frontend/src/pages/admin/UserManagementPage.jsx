// src/pages/admin/UserManagementPage.jsx
// Full user management: Create, Edit, Toggle, Change Password, Profile Photo

import { useState, useRef } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../../api/axios';
import Badge from '../../components/ui/Badge';
import Modal from '../../components/ui/Modal';
import EmptyState from '../../components/ui/EmptyState';
import FilterBar from '../../components/ui/FilterBar';

// ── Avatar Component ──────────────────────────────────────

function UserAvatar({ user, size = 'md' }) {
    const sizes = {
        sm: 'w-8 h-8 text-sm',
        md: 'w-10 h-10 text-base',
        lg: 'w-16 h-16 text-2xl',
    };
    const initial = user?.fullname?.charAt(0)?.toUpperCase() || '?';

    if (user?.profile_photo_url) {
        return (
            <img
                src={user.profile_photo_url}
                alt={user.fullname}
                className={`${sizes[size]} rounded-full object-cover border-2 border-mitra-gold/30`}
                onError={e => { e.target.style.display = 'none'; }}
            />
        );
    }
    return (
        <div className={`${sizes[size]} rounded-full bg-mitra-gold flex items-center justify-center font-bold text-mitra-brown flex-shrink-0`}>
            {initial}
        </div>
    );
}

// ── Profile Photo Upload ──────────────────────────────────

function PhotoUpload({ currentUrl, onChange }) {
    const inputRef = useRef();
    const [preview, setPreview] = useState(currentUrl || null);

    const handleFile = (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error('Photo must be under 5MB.'); return; }
        onChange(file);
        const reader = new FileReader();
        reader.onloadend = () => setPreview(reader.result);
        reader.readAsDataURL(file);
    };

    return (
        <div className="flex flex-col items-center gap-3">
            <div
                onClick={() => inputRef.current?.click()}
                className="relative w-24 h-24 rounded-full overflow-hidden cursor-pointer group border-4 border-mitra-gold/30 hover:border-mitra-gold transition-colors"
            >
                {preview ? (
                    <img src={preview} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                    <div className="w-full h-full bg-mitra-gold flex items-center justify-center text-mitra-brown text-3xl font-bold">
                        👤
                    </div>
                )}
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                        <path d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
                        <path d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                </div>
            </div>
            <input ref={inputRef} type="file" accept="image/*" className="hidden"
                onChange={e => handleFile(e.target.files[0])} />
            <button type="button" onClick={() => inputRef.current?.click()}
                className="text-xs text-mitra-gold hover:text-mitra-gold-dark font-semibold">
                {preview ? 'Change Photo' : 'Upload Photo'}
            </button>
            {preview && currentUrl !== preview && (
                <button type="button"
                    onClick={() => { setPreview(null); onChange(null); }}
                    className="text-xs text-red-500 hover:text-red-700">
                    Remove
                </button>
            )}
        </div>
    );
}

// ── Password Field with Show/Hide ─────────────────────────

function PasswordField({ label, value, onChange, placeholder, required, name }) {
    const [show, setShow] = useState(false);
    return (
        <div>
            <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                {label}{required && <span className="text-red-500 ml-0.5">*</span>}
            </label>
            <div className="relative">
                <input
                    type={show ? 'text' : 'password'}
                    name={name}
                    value={value}
                    onChange={onChange}
                    placeholder={placeholder}
                    required={required}
                    autoComplete="new-password"
                    className="form-input pr-20"
                />
                <button
                    type="button"
                    onClick={() => setShow(s => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-gray-400 hover:text-gray-600 transition-colors select-none"
                >
                    {show ? 'Hide' : 'Show'}
                </button>
            </div>
        </div>
    );
}

// ── User Form (Create / Edit) ─────────────────────────────

function UserForm({ user, roles, onClose, onSuccess }) {
    const isEdit = !!user;
    const [form, setForm] = useState({
        username: user?.username || '',
        fullname: user?.fullname || '',
        email: user?.email || '',
        role: user?.role || '',
        department: user?.department || 'Sales',
        status: user?.status || 'Active',
        password: '',
        confirm_password: '',
    });
    const [photoFile, setPhotoFile] = useState(null);
    const [loading, setLoading] = useState(false);

    const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

    const selectedRole = roles.find(r => r.id === Number(form.role));

    const DEPARTMENTS = ['Sales', 'Architecture', 'Warehouse', 'Logistics', 'Management'];

    const handleSubmit = async (e) => {
        e.preventDefault();

        if (!isEdit && form.password !== form.confirm_password) {
            toast.error('Passwords do not match.');
            return;
        }

        setLoading(true);
        try {
            const fd = new FormData();

            if (!isEdit) {
                fd.append('username', form.username.trim().toLowerCase());
                fd.append('password', form.password);
                fd.append('confirm_password', form.confirm_password);
            }

            fd.append('fullname', form.fullname);
            fd.append('email', form.email);
            fd.append('role', form.role);
            fd.append('department', form.department);
            fd.append('status', form.status);

            if (photoFile) fd.append('profile_photo', photoFile);

            const config = { headers: { 'Content-Type': 'multipart/form-data' } };

            if (isEdit) {
                await api.patch(`/auth/users/${user.id}/`, fd, config);
                toast.success(`${form.fullname}'s account updated.`);
            } else {
                await api.post('/auth/users/', fd, config);
                toast.success(`Account for ${form.fullname} created successfully.`);
            }
            onSuccess();
        } catch (err) {
            const errors = err.response?.data;
            if (errors && typeof errors === 'object') {
                Object.entries(errors).forEach(([k, msgs]) => {
                    const m = Array.isArray(msgs) ? msgs[0] : msgs;
                    toast.error(`${k === 'non_field_errors' ? '' : k + ': '}${m}`);
                });
            } else {
                toast.error('Failed to save user.');
            }
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">

            {/* Profile photo */}
            <div className="flex justify-center pb-2">
                <PhotoUpload
                    currentUrl={user?.profile_photo_url}
                    onChange={setPhotoFile}
                />
            </div>

            {/* Basic info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

                {!isEdit && (
                    <div className="sm:col-span-2">
                        <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                            Username <span className="text-red-500">*</span>
                        </label>
                        <input className="form-input" value={form.username}
                            onChange={e => set('username', e.target.value)}
                            required placeholder="Login credential (lowercase)"
                            autoComplete="off" />
                        <p className="text-xs text-gray-400 mt-1">This will be the login credential. Use lowercase letters only.</p>
                    </div>
                )}

                <div className={isEdit ? 'sm:col-span-2' : 'sm:col-span-2'}>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Full Name <span className="text-red-500">*</span>
                    </label>
                    <input className="form-input" value={form.fullname}
                        onChange={e => set('fullname', e.target.value)}
                        required placeholder="Employee's full name" />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Email</label>
                    <input type="email" className="form-input" value={form.email}
                        onChange={e => set('email', e.target.value)}
                        placeholder="email@example.com" />
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">
                        Role <span className="text-red-500">*</span>
                    </label>
                    <select className="form-input" value={form.role}
                        onChange={e => set('role', e.target.value)} required>
                        <option value="">— Select Role —</option>
                        {roles.map(r => <option key={r.id} value={r.id}>{r.role_name}</option>)}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Department</label>
                    <select className="form-input" value={form.department}
                        onChange={e => set('department', e.target.value)}>
                        {DEPARTMENTS.map(d => <option key={d} value={d}>{d}</option>)}
                    </select>
                </div>

                <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1.5 uppercase tracking-wide">Status</label>
                    <select className="form-input" value={form.status}
                        onChange={e => set('status', e.target.value)}>
                        <option value="Active">Active</option>
                        <option value="Inactive">Inactive</option>
                    </select>
                </div>
            </div>

            {/* Role permissions preview */}
            {selectedRole && (
                <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                    <p className="text-xs font-semibold text-blue-800 mb-2 uppercase tracking-wide">
                        {selectedRole.role_name} — Permissions
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                        {Object.entries(selectedRole.permissions || {}).map(([key, val]) => (
                            <div key={key} className="flex items-center gap-2">
                                <span className={`w-3 h-3 rounded-full flex-shrink-0 ${val ? 'bg-green-500' : 'bg-red-300'}`} />
                                <span className="text-xs text-blue-900">
                                    {key.replace(/_/g, ' ')}
                                </span>
                                <span className={`text-xs font-bold ml-auto ${val ? 'text-green-600' : 'text-red-400'}`}>
                                    {val ? 'Yes' : 'No'}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Password — only on create */}
            {!isEdit && (
                <div className="border-t border-gray-100 pt-4">
                    <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Set Password</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <PasswordField
                            label="Password"
                            value={form.password}
                            onChange={e => set('password', e.target.value)}
                            placeholder="Min. 8 characters"
                            required
                            name="new-password"
                        />
                        <PasswordField
                            label="Confirm Password"
                            value={form.confirm_password}
                            onChange={e => set('confirm_password', e.target.value)}
                            placeholder="Repeat password"
                            required
                            name="confirm-new-password"
                        />
                    </div>
                    {form.password && form.confirm_password && (
                        <p className={`text-xs mt-2 font-semibold ${form.password === form.confirm_password ? 'text-green-600' : 'text-red-500'
                            }`}>
                            {form.password === form.confirm_password ? '✓ Passwords match' : '✗ Passwords do not match'}
                        </p>
                    )}
                </div>
            )}

            {/* Buttons */}
            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-bold text-sm rounded-lg transition-colors disabled:opacity-50">
                    {loading ? 'Saving...' : (isEdit ? 'Save Changes' : 'Create Account')}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold text-sm rounded-lg transition-colors">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Change Password Form ──────────────────────────────────

function ChangePasswordForm({ user, onClose, onSuccess }) {
    const [pw, setPw] = useState('');
    const [cpw, setCpw] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (pw !== cpw) { toast.error('Passwords do not match.'); return; }
        setLoading(true);
        try {
            await api.post(`/auth/users/${user.id}/change-password/`, {
                new_password: pw,
                confirm_password: cpw,
            });
            toast.success(`Password changed for ${user.fullname}.`);
            onSuccess();
        } catch (err) {
            const msg = err.response?.data?.confirm_password?.[0]
                || err.response?.data?.new_password?.[0]
                || err.response?.data?.detail
                || 'Failed to change password.';
            toast.error(msg);
        } finally {
            setLoading(false);
        }
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center gap-3 p-3 bg-orange-50 border border-orange-200 rounded-xl">
                <UserAvatar user={user} size="md" />
                <div>
                    <p className="font-semibold text-gray-800 text-sm">{user.fullname}</p>
                    <p className="text-xs text-gray-500">@{user.username}</p>
                </div>
            </div>

            <PasswordField
                label="New Password"
                value={pw}
                onChange={e => setPw(e.target.value)}
                placeholder="Min. 8 characters"
                required
                name="change-pw"
            />
            <PasswordField
                label="Confirm New Password"
                value={cpw}
                onChange={e => setCpw(e.target.value)}
                placeholder="Repeat new password"
                required
                name="confirm-change-pw"
            />
            {pw && cpw && (
                <p className={`text-xs font-semibold ${pw === cpw ? 'text-green-600' : 'text-red-500'}`}>
                    {pw === cpw ? '✓ Passwords match' : '✗ Passwords do not match'}
                </p>
            )}

            <div className="flex gap-3 pt-2">
                <button type="submit" disabled={loading}
                    className="px-6 py-2.5 bg-orange-500 hover:bg-orange-600 text-white font-bold text-sm rounded-lg disabled:opacity-50">
                    {loading ? 'Saving...' : 'Change Password'}
                </button>
                <button type="button" onClick={onClose}
                    className="px-6 py-2.5 bg-gray-100 text-gray-700 font-semibold text-sm rounded-lg">
                    Cancel
                </button>
            </div>
        </form>
    );
}

// ── Main Page ─────────────────────────────────────────────

export default function UserManagementPage() {
    const qc = useQueryClient();
    const [search, setSearch] = useState('');
    const [deptFilter, setDeptFilter] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [modal, setModal] = useState(null); // null | 'create' | 'edit' | 'password'
    const [selectedUser, setSelectedUser] = useState(null);

    const { data: usersData, isLoading } = useQuery({
        queryKey: ['users', search, deptFilter, statusFilter],
        queryFn: () => api.get('/auth/users/', {
            params: {
                search: search || undefined,
                department: deptFilter || undefined,
                status: statusFilter || undefined,
            }
        }).then(r => r.data?.results || r.data || []),
    });

    const { data: rolesData } = useQuery({
        queryKey: ['roles'],
        queryFn: () => api.get('/auth/roles/').then(r => r.data?.results || r.data || []),
    });

    const users = usersData || [];
    const roles = rolesData || [];

    const handleToggle = async (user) => {
        const action = user.status === 'Active' ? 'deactivate' : 'activate';
        if (!window.confirm(`${action.charAt(0).toUpperCase() + action.slice(1)} ${user.fullname}?`)) return;
        try {
            const res = await api.post(`/auth/users/${user.id}/toggle/`);
            qc.invalidateQueries(['users']);
            toast.success(`${user.fullname} ${res.data.new_status === 'Active' ? 'activated' : 'deactivated'}.`);
        } catch {
            toast.error('Failed to update status.');
        }
    };

    const openCreate = () => { setSelectedUser(null); setModal('create'); };
    const openEdit = (u) => { setSelectedUser(u); setModal('edit'); };
    const openPassword = (u) => { setSelectedUser(u); setModal('password'); };
    const closeModal = () => { setModal(null); setSelectedUser(null); };
    const handleSuccess = () => { qc.invalidateQueries(['users']); closeModal(); };

    const DEPARTMENTS = ['Sales', 'Architecture', 'Warehouse', 'Logistics', 'Management'];

    const roleColors = {
        Admin: 'gold', Sales: 'blue', Architect: 'purple',
        Warehouse: 'orange', Driver: 'green',
    };

    return (
        <div className="space-y-5">

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h2 className="text-xl font-bold text-gray-800">User Accounts</h2>
                    <p className="text-sm text-gray-500 mt-0.5">
                        {users.length} account{users.length !== 1 ? 's' : ''}
                    </p>
                </div>
                <button
                    onClick={openCreate}
                    className="flex items-center gap-2 bg-mitra-gold hover:bg-mitra-gold-dark text-mitra-brown font-semibold text-sm px-4 py-2.5 rounded-lg transition-colors shadow-sm flex-shrink-0"
                >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                        <path d="M12 4v16m8-8H4" />
                    </svg>
                    New Account
                </button>
            </div>

            {/* Filters */}
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search name or username..."
                filters={[
                    {
                        value: deptFilter,
                        onChange: setDeptFilter,
                        placeholder: 'All Departments',
                        options: DEPARTMENTS.map(d => ({ value: d, label: d })),
                    },
                    {
                        value: statusFilter,
                        onChange: setStatusFilter,
                        placeholder: 'All Statuses',
                        options: [
                            { value: 'Active',   label: 'Active' },
                            { value: 'Inactive', label: 'Inactive' },
                        ],
                    },
                ]}
                onClear={() => { setSearch(''); setDeptFilter(''); setStatusFilter(''); }}
            />

            {/* User table */}
            {isLoading ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm flex items-center justify-center py-16">
                    <div className="flex items-center gap-3 text-gray-400">
                        <svg className="animate-spin w-5 h-5" viewBox="0 0 24 24">
                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                        </svg>
                        Loading users...
                    </div>
                </div>
            ) : users.length === 0 ? (
                <div className="bg-white rounded-xl border border-gray-100 shadow-sm">
                    <EmptyState icon="👤" title="No user accounts found"
                        description="No accounts match your filters."
                        action={<button onClick={openCreate}
                            className="px-4 py-2 bg-mitra-gold text-mitra-brown text-sm font-semibold rounded-lg">
                            Create First Account
                        </button>}
                    />
                </div>
            ) : (
                <>
                    {/* Desktop table */}
                    <div className="hidden md:block bg-white rounded-xl border border-gray-100 shadow-sm overflow-hidden">
                        <table className="w-full text-sm">
                            <thead>
                                <tr className="bg-gray-50 border-b border-gray-100">
                                    {['Name', 'Username', 'Role', 'Department', 'Status', 'Joined', 'Actions'].map(h => (
                                        <th key={h} className="text-left px-5 py-3.5 font-semibold text-gray-600 text-xs uppercase tracking-wide">
                                            {h}
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {users.map(u => (
                                    <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-3">
                                                <UserAvatar user={u} size="sm" />
                                                <div>
                                                    <p className="font-semibold text-gray-800">{u.fullname}</p>
                                                    <p className="text-xs text-gray-400">{u.email || '—'}</p>
                                                </div>
                                            </div>
                                        </td>
                                        <td className="px-5 py-3.5 font-mono text-xs text-gray-600">
                                            @{u.username}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <Badge color={roleColors[u.role_name] || 'gray'}>
                                                {u.role_name || 'No Role'}
                                            </Badge>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-600">{u.department}</td>
                                        <td className="px-5 py-3.5">
                                            <Badge color={u.status === 'Active' ? 'green' : 'red'}>
                                                {u.status}
                                            </Badge>
                                        </td>
                                        <td className="px-5 py-3.5 text-xs text-gray-400">
                                            {u.date_joined ? format(new Date(u.date_joined), 'MMM d, yyyy') : '—'}
                                        </td>
                                        <td className="px-5 py-3.5">
                                            <div className="flex items-center gap-2">
                                                <button onClick={() => openEdit(u)}
                                                    className="text-xs text-blue-600 hover:text-blue-800 font-medium">
                                                    Edit
                                                </button>
                                                <span className="text-gray-300">|</span>
                                                <button onClick={() => openPassword(u)}
                                                    className="text-xs text-orange-500 hover:text-orange-700 font-medium">
                                                    Password
                                                </button>
                                                <span className="text-gray-300">|</span>
                                                <button onClick={() => handleToggle(u)}
                                                    className={`text-xs font-medium ${u.status === 'Active'
                                                        ? 'text-red-500 hover:text-red-700'
                                                        : 'text-green-600 hover:text-green-800'
                                                        }`}>
                                                    {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* Mobile cards */}
                    <div className="md:hidden space-y-3">
                        {users.map(u => (
                            <div key={u.id} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
                                <div className="flex items-start gap-3 mb-3">
                                    <UserAvatar user={u} size="md" />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-bold text-gray-800 truncate">{u.fullname}</p>
                                        <p className="text-xs text-gray-500 font-mono">@{u.username}</p>
                                        <div className="flex items-center gap-2 mt-1">
                                            <Badge color={roleColors[u.role_name] || 'gray'}>{u.role_name || 'No Role'}</Badge>
                                            <Badge color={u.status === 'Active' ? 'green' : 'red'}>{u.status}</Badge>
                                        </div>
                                    </div>
                                </div>
                                <p className="text-xs text-gray-500 mb-3">{u.department} Department</p>
                                <div className="flex gap-2 pt-2 border-t border-gray-100">
                                    <button onClick={() => openEdit(u)}
                                        className="flex-1 py-1.5 text-xs font-semibold text-blue-600 bg-blue-50 rounded-lg">
                                        Edit
                                    </button>
                                    <button onClick={() => openPassword(u)}
                                        className="flex-1 py-1.5 text-xs font-semibold text-orange-500 bg-orange-50 rounded-lg">
                                        Password
                                    </button>
                                    <button onClick={() => handleToggle(u)}
                                        className={`flex-1 py-1.5 text-xs font-semibold rounded-lg ${u.status === 'Active'
                                            ? 'text-red-600 bg-red-50'
                                            : 'text-green-600 bg-green-50'
                                            }`}>
                                        {u.status === 'Active' ? 'Deactivate' : 'Activate'}
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* Modals */}
            <Modal
                isOpen={modal === 'create'}
                onClose={closeModal}
                title="Create New User Account"
                size="lg"
            >
                <UserForm
                    user={null}
                    roles={roles}
                    onClose={closeModal}
                    onSuccess={handleSuccess}
                />
            </Modal>

            <Modal
                isOpen={modal === 'edit'}
                onClose={closeModal}
                title={selectedUser ? `Edit: ${selectedUser.fullname}` : 'Edit User'}
                size="lg"
            >
                {selectedUser && (
                    <UserForm
                        user={selectedUser}
                        roles={roles}
                        onClose={closeModal}
                        onSuccess={handleSuccess}
                    />
                )}
            </Modal>

            <Modal
                isOpen={modal === 'password'}
                onClose={closeModal}
                title="Change Password"
                size="sm"
            >
                {selectedUser && (
                    <ChangePasswordForm
                        user={selectedUser}
                        onClose={closeModal}
                        onSuccess={handleSuccess}
                    />
                )}
            </Modal>
        </div>
    );
}