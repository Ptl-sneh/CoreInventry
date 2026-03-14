import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AuthPage() {
  const [tab, setTab] = useState('login');
  const [form, setForm] = useState({ username: '', email: '', password: '', first_name: '', last_name: '', role: 'staff' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { login, register } = useAuth();
  const navigate = useNavigate();

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const handleLogin = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await login(form.username, form.password);
      navigate('/');
    } catch {
      setError('Invalid username or password.');
    } finally { setLoading(false); }
  };

  const handleRegister = async e => {
    e.preventDefault();
    setError(''); setLoading(true);
    try {
      await register(form);
      await login(form.username, form.password);
      navigate('/');
    } catch (err) {
      const d = err.response?.data;
      setError(d ? Object.values(d).flat().join(' ') : 'Registration failed.');
    } finally { setLoading(false); }
  };

  return (
    <div className="auth-page">
      <div className="auth-bg-grid" />
      <div className="auth-bg-glow" />

      <div className="auth-card">
        <div className="auth-logo">
          <div className="name">Core<span>Inventory</span></div>
          <div className="tagline">AI-Powered Inventory Management System</div>
        </div>

        <div className="auth-tabs">
          <button className={`auth-tab${tab === 'login' ? ' active' : ''}`} onClick={() => { setTab('login'); setError(''); }}>
            Sign In
          </button>
          <button className={`auth-tab${tab === 'register' ? ' active' : ''}`} onClick={() => { setTab('register'); setError(''); }}>
            Create Account
          </button>
        </div>

        {error && <div className="ci-alert ci-alert-danger">{error}</div>}

        {tab === 'login' ? (
          <form onSubmit={handleLogin}>
            <div style={{ marginBottom: 16 }}>
              <label className="ci-form-label">Username</label>
              <input className="ci-input" value={form.username} onChange={e => set('username', e.target.value)} placeholder="admin" required autoFocus />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label className="ci-form-label">Password</label>
              <input className="ci-input" type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="••••••••" required />
            </div>
            <button className="ci-btn ci-btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In →'}
            </button>
            <div style={{ marginTop: 16, padding: 12, background: '#F8FAFC', borderRadius: 8, fontSize: 12, color: '#64748B' }}>
              <strong>Demo:</strong> admin / admin123 &nbsp;|&nbsp; staff / staff123
            </div>
          </form>
        ) : (
          <form onSubmit={handleRegister}>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
              <div>
                <label className="ci-form-label">First Name</label>
                <input className="ci-input" value={form.first_name} onChange={e => set('first_name', e.target.value)} placeholder="Rajan" />
              </div>
              <div>
                <label className="ci-form-label">Last Name</label>
                <input className="ci-input" value={form.last_name} onChange={e => set('last_name', e.target.value)} placeholder="Mehta" />
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="ci-form-label">Username</label>
              <input className="ci-input" value={form.username} onChange={e => set('username', e.target.value)} placeholder="rajan_mehta" required />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="ci-form-label">Email</label>
              <input className="ci-input" type="email" value={form.email} onChange={e => set('email', e.target.value)} placeholder="rajan@company.com" />
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="ci-form-label">Password</label>
              <input className="ci-input" type="password" value={form.password} onChange={e => set('password', e.target.value)} placeholder="Min. 6 characters" required />
            </div>
            <div style={{ marginBottom: 24 }}>
              <label className="ci-form-label">Role</label>
              <select className="ci-select" value={form.role} onChange={e => set('role', e.target.value)}>
                <option value="staff">Warehouse Staff</option>
                <option value="manager">Inventory Manager</option>
              </select>
            </div>
            <button className="ci-btn ci-btn-primary" style={{ width: '100%', justifyContent: 'center', padding: '12px' }} disabled={loading}>
              {loading ? 'Creating account...' : 'Create Account →'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
