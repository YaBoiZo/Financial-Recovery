import React, { useState } from 'react';
import GalaxyBackground from './GalaxyBackground';
import SunlightBackground from './SunlightBackground';

const USERS_LIST_KEY = 'finrecovery_users';
function loadUsersList() { try { const d = localStorage.getItem(USERS_LIST_KEY); return d ? JSON.parse(d) : []; } catch(e) { return []; } }
function saveUsersList(list) { try { localStorage.setItem(USERS_LIST_KEY, JSON.stringify(list)); } catch(e) {} }

function LoginScreen({ onSelect, darkMode }) {
    const [users, setUsers] = useState(() => loadUsersList());
    const [newName, setNewName] = useState('');
    const [error, setError] = useState('');

    const handleCreate = () => {
        const name = newName.trim();
        if (!name) return;
        if (users.includes(name)) { setError('Profile name already exists'); return; }
        const updated = [...users, name];
        saveUsersList(updated);
        setUsers(updated);
        setNewName('');
        setError('');
        onSelect(name);
    };

    return (
        <div className="login-screen">
            {darkMode ? <GalaxyBackground /> : <SunlightBackground />}
            <div className="login-card">
                <div className="login-logo">💰</div>
                <h1 style={{ color: '#38BFFF', fontSize: '1.8rem', fontWeight: 700, margin: 0 }}>Financial Recovery</h1>
                <p style={{ color: '#94a3b8', fontSize: '0.875rem', margin: 0 }}>Select your profile or create a new one</p>
                {users.length > 0 && (
                    <div className="login-profiles">
                        {users.map(u => (
                            <button key={u} className="login-profile-btn" onClick={() => onSelect(u)}>
                                <div className="login-avatar">{u[0].toUpperCase()}</div>
                                <span>{u}</span>
                                <span style={{ marginLeft: 'auto', fontSize: 11, color: '#64748b' }}>→</span>
                            </button>
                        ))}
                    </div>
                )}
                <div className="login-create">
                    <input
                        value={newName}
                        onChange={e => { setNewName(e.target.value); setError(''); }}
                        onKeyDown={e => e.key === 'Enter' && handleCreate()}
                        placeholder="New profile name..."
                        className="login-input"
                    />
                    <button className="login-create-btn" onClick={handleCreate}>
                        Create
                    </button>
                </div>
                {error && <p style={{ color: '#FB7185', fontSize: 12 }}>{error}</p>}
                <p style={{ color: '#334155', fontSize: 11, textAlign: 'center', marginTop: 8 }}>Each profile has isolated data — perfect for couples or family members</p>
            </div>
        </div>
    );
}

export default LoginScreen;
