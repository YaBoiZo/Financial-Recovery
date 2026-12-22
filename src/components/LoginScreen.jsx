import { PERSONAL } from '../utils/personal';
import React, { useState, useEffect, useRef } from 'react';
import { Eye, EyeOff, Lock, ArrowRight, UserPlus, ArrowLeft, ShieldCheck, Trash2 } from 'lucide-react';
import GalaxyBackground from './GalaxyBackground';
import SunlightBackground from './SunlightBackground';
import {
    loadUsers, createUser, verifyPassword, setPassword,
    removeUser, ensureUser, setActiveUser,
} from '../utils/auth';

// Views: 'pick' → choose a profile · 'signin' → password · 'setpw' → first-run · 'create'
function LoginScreen({ onSelect, darkMode }) {
    const [users, setUsers] = useState([]);
    const [view, setView] = useState('pick');
    const [selected, setSelected] = useState(null);

    const [password, setPasswordValue] = useState('');
    const [confirm, setConfirm] = useState('');
    const [newName, setNewName] = useState('');
    const [showPw, setShowPw] = useState(false);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(null);

    const pwRef = useRef(null);

    // Seed the owner's profile on first run. ensureUser() is a no-op if a
    // profile with that name already exists, so an existing profile —
    // and its data — is never overwritten.
    useEffect(() => {
        if (PERSONAL.ownerProfile) ensureUser(PERSONAL.ownerProfile);
        setUsers(loadUsers());
    }, []);

    useEffect(() => {
        if ((view === 'signin' || view === 'setpw') && pwRef.current) pwRef.current.focus();
    }, [view]);

    const reset = () => { setPasswordValue(''); setConfirm(''); setError(''); setShowPw(false); };

    const goTo = (nextView, user = null) => {
        reset();
        setSelected(user);
        setView(nextView);
    };

    const enter = (name) => {
        setActiveUser(name);
        onSelect(name);
    };

    const handlePick = async (user) => {
        if (!user.hash) {
            // No password yet — first run for this profile. Let them set one.
            goTo('setpw', user);
            return;
        }
        goTo('signin', user);
    };

    const handleSignIn = async () => {
        if (busy) return;
        setBusy(true);
        setError('');
        const res = await verifyPassword(selected.name, password);
        setBusy(false);
        if (!res.ok) { setError(res.error); setPasswordValue(''); return; }
        enter(selected.name);
    };

    const handleSetPassword = async (skip = false) => {
        if (busy) return;
        if (skip) { enter(selected.name); return; }
        if (password.length < 4) { setError('Use at least 4 characters.'); return; }
        if (password !== confirm) { setError('Passwords do not match.'); return; }
        setBusy(true);
        const res = await setPassword(selected.name, password);
        setBusy(false);
        if (!res.ok) { setError(res.error); return; }
        setUsers(loadUsers());
        enter(selected.name);
    };

    const handleCreate = async () => {
        if (busy) return;
        if (password && password !== confirm) { setError('Passwords do not match.'); return; }
        if (password && password.length < 4) { setError('Use at least 4 characters.'); return; }
        setBusy(true);
        const res = await createUser(newName, password);
        setBusy(false);
        if (!res.ok) { setError(res.error); return; }
        setUsers(loadUsers());
        setNewName('');
        enter(res.user.name);
    };

    const handleDelete = (name) => {
        removeUser(name);
        setUsers(loadUsers());
        setConfirmDelete(null);
    };

    const initials = (n) => n.trim().slice(0, 1).toUpperCase();

    return (
        <div className="login-screen">
            {darkMode ? <GalaxyBackground /> : <SunlightBackground />}

            <div className="login-card">
                <div className="login-logo" aria-hidden="true">💰</div>
                <h1 className="login-title">Financial Recovery</h1>

                {/* ── Choose a profile ── */}
                {view === 'pick' && (
                    <>
                        <p className="login-sub">Sign in to your profile to continue.</p>
                        <div className="login-profiles">
                            {users.map(u => (
                                <div key={u.name} className="login-profile-row">
                                    <button
                                        className="login-profile-btn"
                                        onClick={() => handlePick(u)}
                                        aria-label={`Sign in as ${u.name}`}
                                    >
                                        <div className="login-avatar">{initials(u.name)}</div>
                                        <span className="login-profile-name">{u.name}</span>
                                        <span className="login-profile-meta">
                                            {u.hash
                                                ? <><Lock size={11} aria-hidden="true" /> Protected</>
                                                : 'Set a password'}
                                        </span>
                                        <ArrowRight size={14} className="login-profile-arrow" aria-hidden="true" />
                                    </button>
                                    <button
                                        className="login-delete-btn"
                                        title={`Delete profile ${u.name}`}
                                        aria-label={`Delete profile ${u.name}`}
                                        onClick={() => setConfirmDelete(u.name)}
                                    >
                                        <Trash2 size={13} aria-hidden="true" />
                                    </button>
                                </div>
                            ))}
                            {users.length === 0 && (
                                <p className="login-empty">No profiles yet — create one to get started.</p>
                            )}
                        </div>

                        <button className="login-secondary-btn" onClick={() => goTo('create')}>
                            <UserPlus size={14} aria-hidden="true" /> Create a new profile
                        </button>
                    </>
                )}

                {/* ── Password prompt ── */}
                {view === 'signin' && selected && (
                    <>
                        <div className="login-avatar login-avatar-lg">{initials(selected.name)}</div>
                        <p className="login-sub">Welcome back, <strong>{selected.name}</strong></p>
                        <div className="login-field">
                            <input
                                ref={pwRef}
                                type={showPw ? 'text' : 'password'}
                                className="login-input"
                                value={password}
                                placeholder="Password"
                                autoComplete="current-password"
                                onChange={e => { setPasswordValue(e.target.value); setError(''); }}
                                onKeyDown={e => e.key === 'Enter' && handleSignIn()}
                            />
                            <button
                                className="login-eye"
                                type="button"
                                onClick={() => setShowPw(s => !s)}
                                aria-label={showPw ? 'Hide password' : 'Show password'}
                            >
                                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                        {error && <p className="login-error" role="alert">{error}</p>}
                        <button className="login-primary-btn" onClick={handleSignIn} disabled={busy}>
                            {busy ? 'Checking…' : 'Sign in'}
                        </button>
                        <button className="login-back" onClick={() => goTo('pick')}>
                            <ArrowLeft size={13} aria-hidden="true" /> Back to profiles
                        </button>
                    </>
                )}

                {/* ── First-run password setup ── */}
                {view === 'setpw' && selected && (
                    <>
                        <div className="login-avatar login-avatar-lg">{initials(selected.name)}</div>
                        <p className="login-sub">
                            Hi <strong>{selected.name}</strong> — set a password for this profile.
                        </p>
                        <div className="login-field">
                            <input
                                ref={pwRef}
                                type={showPw ? 'text' : 'password'}
                                className="login-input"
                                value={password}
                                placeholder="New password"
                                autoComplete="new-password"
                                onChange={e => { setPasswordValue(e.target.value); setError(''); }}
                            />
                            <button
                                className="login-eye"
                                type="button"
                                onClick={() => setShowPw(s => !s)}
                                aria-label={showPw ? 'Hide password' : 'Show password'}
                            >
                                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                        <input
                            type={showPw ? 'text' : 'password'}
                            className="login-input"
                            value={confirm}
                            placeholder="Confirm password"
                            autoComplete="new-password"
                            onChange={e => { setConfirm(e.target.value); setError(''); }}
                            onKeyDown={e => e.key === 'Enter' && handleSetPassword()}
                        />
                        {error && <p className="login-error" role="alert">{error}</p>}
                        <button className="login-primary-btn" onClick={() => handleSetPassword()} disabled={busy}>
                            {busy ? 'Saving…' : 'Set password & continue'}
                        </button>
                        <button className="login-back" onClick={() => handleSetPassword(true)}>
                            Skip for now
                        </button>
                    </>
                )}

                {/* ── Create profile ── */}
                {view === 'create' && (
                    <>
                        <p className="login-sub">Create a new profile. Each one keeps its own separate data.</p>
                        <input
                            className="login-input"
                            value={newName}
                            placeholder="Profile name"
                            onChange={e => { setNewName(e.target.value); setError(''); }}
                        />
                        <div className="login-field">
                            <input
                                type={showPw ? 'text' : 'password'}
                                className="login-input"
                                value={password}
                                placeholder="Password (optional)"
                                autoComplete="new-password"
                                onChange={e => { setPasswordValue(e.target.value); setError(''); }}
                            />
                            <button
                                className="login-eye"
                                type="button"
                                onClick={() => setShowPw(s => !s)}
                                aria-label={showPw ? 'Hide password' : 'Show password'}
                            >
                                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                            </button>
                        </div>
                        {password && (
                            <input
                                type={showPw ? 'text' : 'password'}
                                className="login-input"
                                value={confirm}
                                placeholder="Confirm password"
                                autoComplete="new-password"
                                onChange={e => { setConfirm(e.target.value); setError(''); }}
                                onKeyDown={e => e.key === 'Enter' && handleCreate()}
                            />
                        )}
                        {error && <p className="login-error" role="alert">{error}</p>}
                        <button className="login-primary-btn" onClick={handleCreate} disabled={busy || !newName.trim()}>
                            {busy ? 'Creating…' : 'Create profile'}
                        </button>
                        <button className="login-back" onClick={() => goTo('pick')}>
                            <ArrowLeft size={13} aria-hidden="true" /> Back to profiles
                        </button>
                    </>
                )}

                <p className="login-note">
                    <ShieldCheck size={12} aria-hidden="true" />
                    <span>
                        Everything stays on this device. The password locks the app on this
                        computer — it does not encrypt the saved file.
                    </span>
                </p>
            </div>

            {/* ── Delete confirmation ── */}
            {confirmDelete && (
                <div className="login-modal-backdrop" onClick={() => setConfirmDelete(null)}>
                    <div className="login-modal" onClick={e => e.stopPropagation()}>
                        <h3>Delete “{confirmDelete}”?</h3>
                        <p>
                            This removes the profile from the sign-in list. Its saved financial
                            data stays on disk unless you clear it from inside the app first.
                        </p>
                        <div className="login-modal-actions">
                            <button className="login-back" onClick={() => setConfirmDelete(null)}>Cancel</button>
                            <button className="login-danger-btn" onClick={() => handleDelete(confirmDelete)}>Delete</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default LoginScreen;
