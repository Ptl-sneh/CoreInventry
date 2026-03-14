import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { ArrowLeft, Plus, Trash2, CheckCircle, ArrowRight } from 'lucide-react';

export default function TransferForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({ from_location: '', to_location: '', status: 'DRAFT', scheduled_date: '', notes: '' });
  const [lines, setLines] = useState([{ product: '', quantity: 0 }]);
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products/'), api.get('/locations/')]).then(([p, l]) => {
      setProducts(p.data.results || p.data);
      setLocations(l.data.results || l.data);
    });
    if (isEdit) {
      api.get(`/transfers/${id}/`).then(r => {
        const d = r.data;
        setForm({ from_location: d.from_location, to_location: d.to_location, status: d.status, scheduled_date: d.scheduled_date || '', notes: d.notes || '' });
        setLines(d.lines?.map(l => ({ product: l.product, quantity: l.quantity })) || [{ product: '', quantity: 0 }]);
      });
    }
  }, [id]);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setLine = (i, k, v) => setLines(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  const addLine = () => setLines(ls => [...ls, { product: '', quantity: 0 }]);
  const removeLine = i => setLines(ls => ls.filter((_, idx) => idx !== i));

  const fromLoc = locations.find(l => String(l.id) === String(form.from_location));
  const toLoc = locations.find(l => String(l.id) === String(form.to_location));

  const save = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { ...form, lines: lines.filter(l => l.product) };
      if (isEdit) await api.put(`/transfers/${id}/`, payload);
      else await api.post('/transfers/', payload);
      setSuccess('Transfer saved!');
      setTimeout(() => navigate('/transfers'), 1200);
    } catch (err) {
      setError(JSON.stringify(err.response?.data || 'Error'));
    } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="ci-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ci-btn-icon" onClick={() => navigate('/transfers')}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="ci-page-title">{isEdit ? 'Edit Transfer' : 'New Internal Transfer'}</h1>
            <div className="ci-page-subtitle">
              {fromLoc && toLoc ? `${fromLoc.code} → ${toLoc.code}` : 'Move stock between locations'}
            </div>
          </div>
        </div>
        <button className="ci-btn ci-btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : <><CheckCircle size={15} /> Save Transfer</>}
        </button>
      </div>

      {error && <div className="ci-alert ci-alert-danger">{error}</div>}
      {success && <div className="ci-alert ci-alert-success">{success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 24 }}>
        <div className="ci-card">
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Transfer Details</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="ci-form-label">From Location *</label>
              <select className="ci-select" value={form.from_location} onChange={e => setField('from_location', e.target.value)}>
                <option value="">Select source location...</option>
                {locations.map(l => <option key={l.id} value={l.id}>{l.warehouse_name} — {l.code}</option>)}
              </select>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94A3B8' }}>
              <ArrowRight size={20} />
            </div>
            <div>
              <label className="ci-form-label">To Location *</label>
              <select className="ci-select" value={form.to_location} onChange={e => setField('to_location', e.target.value)}>
                <option value="">Select destination...</option>
                {locations.filter(l => String(l.id) !== String(form.from_location)).map(l => (
                  <option key={l.id} value={l.id}>{l.warehouse_name} — {l.code}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="ci-form-label">Scheduled Date</label>
              <input className="ci-input" type="date" value={form.scheduled_date} onChange={e => setField('scheduled_date', e.target.value)} />
            </div>
            <div>
              <label className="ci-form-label">Status</label>
              <select className="ci-select" value={form.status} onChange={e => setField('status', e.target.value)}>
                {['DRAFT','WAITING','READY','DONE','CANCELED'].map(s => <option key={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="ci-form-label">Notes</label>
              <textarea className="ci-textarea" rows={3} value={form.notes} onChange={e => setField('notes', e.target.value)} />
            </div>
          </div>
        </div>

        <div className="ci-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700, margin: 0 }}>Products to Transfer</h3>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={addLine}><Plus size={13} /> Add Line</button>
          </div>
          {lines.map((line, i) => (
            <div key={i} className="line-item-row" style={{ gridTemplateColumns: '1fr 100px 32px' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Product</div>
                <select className="ci-select" value={line.product} onChange={e => setLine(i, 'product', e.target.value)}>
                  <option value="">Select...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} (stock: {p.total_stock})</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Quantity</div>
                <input className="ci-input" type="number" value={line.quantity} min={0} onChange={e => setLine(i, 'quantity', parseInt(e.target.value) || 0)} />
              </div>
              <button className="ci-btn-icon" style={{ padding: 6, color: '#EF4444' }} onClick={() => removeLine(i)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
