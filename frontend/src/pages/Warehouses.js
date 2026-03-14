import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Plus, Warehouse, MapPin, Trash2, ChevronDown, ChevronRight } from 'lucide-react';

function NewWarehouseForm({ onSave, onCancel }) {
  const [form, setForm] = useState({ name: '', address: '' });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const save = async e => {
    e.preventDefault(); setSaving(true);
    try { await api.post('/warehouses/', form); onSave(); }
    catch {} finally { setSaving(false); }
  };
  return (
    <form onSubmit={save} style={{ background: '#F8FAFC', border: '2px solid #1A56DB', borderRadius: 10, padding: 16, marginBottom: 16 }}>
      <div style={{ fontWeight: 700, marginBottom: 12 }}>New Warehouse</div>
      <div style={{ display: 'grid', gap: 10 }}>
        <div>
          <label className="ci-form-label">Name *</label>
          <input className="ci-input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Main Warehouse" required />
        </div>
        <div>
          <label className="ci-form-label">Address</label>
          <textarea className="ci-textarea" rows={2} value={form.address} onChange={e => set('address', e.target.value)} placeholder="Full address..." />
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit" className="ci-btn ci-btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Create Warehouse'}</button>
          <button type="button" className="ci-btn ci-btn-secondary" onClick={onCancel}>Cancel</button>
        </div>
      </div>
    </form>
  );
}

function NewLocationForm({ warehouseId, onSave, onCancel }) {
  const [form, setForm] = useState({ name: '', code: '', warehouse: warehouseId });
  const [saving, setSaving] = useState(false);
  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const save = async e => {
    e.preventDefault(); setSaving(true);
    try { await api.post('/locations/', { ...form, warehouse: warehouseId }); onSave(); }
    catch {} finally { setSaving(false); }
  };
  return (
    <form onSubmit={save} style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: 8, padding: 12, marginTop: 8 }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 120px auto auto', gap: 8, alignItems: 'end' }}>
        <div>
          <label className="ci-form-label">Location Name *</label>
          <input className="ci-input" value={form.name} onChange={e => set('name', e.target.value)} placeholder="Rack A" required />
        </div>
        <div>
          <label className="ci-form-label">Code *</label>
          <input className="ci-input" value={form.code} onChange={e => set('code', e.target.value)} placeholder="WH1-RACK-A" required />
        </div>
        <button type="submit" className="ci-btn ci-btn-primary ci-btn-sm" disabled={saving}>{saving ? '...' : 'Add'}</button>
        <button type="button" className="ci-btn ci-btn-secondary ci-btn-sm" onClick={onCancel}>✕</button>
      </div>
    </form>
  );
}

function WarehouseCard({ warehouse, locations, onRefresh }) {
  const [expanded, setExpanded] = useState(true);
  const [showNewLoc, setShowNewLoc] = useState(false);

  const wLocs = locations.filter(l => l.warehouse === warehouse.id);

  const deleteWarehouse = async () => {
    if (!window.confirm(`Delete "${warehouse.name}"? This cannot be undone.`)) return;
    try { await api.delete(`/warehouses/${warehouse.id}/`); onRefresh(); }
    catch { alert('Cannot delete — may have existing stock or locations.'); }
  };

  const deleteLocation = async (locId) => {
    if (!window.confirm('Delete this location?')) return;
    try { await api.delete(`/locations/${locId}/`); onRefresh(); }
    catch { alert('Cannot delete — may have existing stock.'); }
  };

  return (
    <div className="ci-card" style={{ marginBottom: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: expanded ? 16 : 0, cursor: 'pointer' }} onClick={() => setExpanded(e => !e)}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: '#EFF6FF', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Warehouse size={20} color="#1A56DB" />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{warehouse.name}</div>
          <div style={{ fontSize: 12, color: '#64748B' }}>{warehouse.address || 'No address set'} · {wLocs.length} location(s)</div>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <span className={`ci-badge ${warehouse.is_active ? 'ci-badge-done' : 'ci-badge-canceled'}`}>
            {warehouse.is_active ? 'Active' : 'Inactive'}
          </span>
          <button className="ci-btn-icon" onClick={e => { e.stopPropagation(); deleteWarehouse(); }}>
            <Trash2 size={14} color="#EF4444" />
          </button>
          {expanded ? <ChevronDown size={16} color="#94A3B8" /> : <ChevronRight size={16} color="#94A3B8" />}
        </div>
      </div>

      {expanded && (
        <>
          <div style={{ borderTop: '1px solid #F1F5F9', paddingTop: 16 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#64748B' }}>Locations</span>
              <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={() => setShowNewLoc(true)}>
                <Plus size={12} /> Add Location
              </button>
            </div>

            {wLocs.length === 0 ? (
              <div style={{ fontSize: 13, color: '#94A3B8', padding: '8px 0' }}>No locations yet. Add one below.</div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
                {wLocs.map(loc => (
                  <div key={loc.id} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: 8, padding: '10px 12px', display: 'flex', alignItems: 'center', gap: 8 }}>
                    <MapPin size={14} color="#6366F1" />
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{loc.name}</div>
                      <div style={{ fontSize: 11, color: '#94A3B8', fontFamily: 'var(--font-mono)' }}>{loc.code}</div>
                    </div>
                    <button
                      className="ci-btn-icon"
                      style={{ padding: 4 }}
                      onClick={() => deleteLocation(loc.id)}
                    >
                      <Trash2 size={12} color="#EF4444" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {showNewLoc && (
              <NewLocationForm
                warehouseId={warehouse.id}
                onSave={() => { setShowNewLoc(false); onRefresh(); }}
                onCancel={() => setShowNewLoc(false)}
              />
            )}
          </div>
        </>
      )}
    </div>
  );
}

export default function Warehouses() {
  const [warehouses, setWarehouses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showNew, setShowNew] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [w, l] = await Promise.all([api.get('/warehouses/'), api.get('/locations/')]);
      setWarehouses(w.data.results || w.data);
      setLocations(l.data.results || l.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  return (
    <div>
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">Warehouses & Locations</h1>
          <div className="ci-page-subtitle">{warehouses.length} warehouse(s) · {locations.length} location(s)</div>
        </div>
        <button className="ci-btn ci-btn-primary" onClick={() => setShowNew(true)}>
          <Plus size={15} /> New Warehouse
        </button>
      </div>

      {showNew && (
        <NewWarehouseForm
          onSave={() => { setShowNew(false); load(); }}
          onCancel={() => setShowNew(false)}
        />
      )}

      {loading ? (
        <div className="ci-loading"><div className="ci-spinner" /><span>Loading warehouses...</span></div>
      ) : warehouses.length === 0 ? (
        <div className="ci-card ci-empty">
          <Warehouse size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
          <div>No warehouses yet. Create your first one above.</div>
        </div>
      ) : (
        warehouses.map(w => (
          <WarehouseCard key={w.id} warehouse={w} locations={locations} onRefresh={load} />
        ))
      )}
    </div>
  );
}
