import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { ArrowLeft, Plus, Trash2, CheckCircle, Sparkles } from 'lucide-react';

export default function AdjustmentForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({ location: '', adjustment_date: new Date().toISOString().slice(0, 10), status: 'DRAFT' });
  const [lines, setLines] = useState([{ product: '', system_qty: 0, counted_qty: 0, ai_suggested_cause: '' }]);
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [aiLoading, setAiLoading] = useState({});
  const [adjId, setAdjId] = useState(id || null);

  useEffect(() => {
    Promise.all([api.get('/products/'), api.get('/locations/')]).then(([p, l]) => {
      setProducts(p.data.results || p.data);
      setLocations(l.data.results || l.data);
    });
    if (isEdit) {
      api.get(`/adjustments/${id}/`).then(r => {
        const d = r.data;
        setForm({ location: d.location, adjustment_date: d.adjustment_date, status: d.status });
        setLines(d.lines?.map(l => ({ id: l.id, product: l.product, system_qty: l.system_qty, counted_qty: l.counted_qty, ai_suggested_cause: l.ai_suggested_cause || '' })) || [{ product: '', system_qty: 0, counted_qty: 0, ai_suggested_cause: '' }]);
      });
    }
  }, [id]);

  // Auto-fill system_qty when product is selected in location context
  const setProduct = async (i, productId) => {
    setLines(ls => ls.map((l, idx) => idx === i ? { ...l, product: productId, system_qty: 0 } : l));
    if (productId && form.location) {
      try {
        const r = await api.get(`/products/${productId}/stock_levels/`);
        const sl = (r.data || []).find(s => String(s.location) === String(form.location));
        if (sl) setLines(ls => ls.map((l, idx) => idx === i ? { ...l, system_qty: sl.quantity } : l));
      } catch {}
    }
  };

  const setLine = (i, k, v) => setLines(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  const addLine = () => setLines(ls => [...ls, { product: '', system_qty: 0, counted_qty: 0, ai_suggested_cause: '' }]);
  const removeLine = i => setLines(ls => ls.filter((_, idx) => idx !== i));
  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));

  const save = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { ...form, lines: lines.filter(l => l.product).map(l => ({ product: l.product, system_qty: l.system_qty, counted_qty: l.counted_qty, ai_suggested_cause: l.ai_suggested_cause })) };
      let res;
      if (isEdit) res = await api.put(`/adjustments/${id}/`, payload);
      else res = await api.post('/adjustments/', payload);
      setAdjId(res.data.id);
      setSuccess('Adjustment saved!');
      setTimeout(() => navigate('/adjustments'), 1200);
    } catch (err) {
      setError(JSON.stringify(err.response?.data || 'Error'));
    } finally { setSaving(false); }
  };

  const getAICause = async (i) => {
    const line = lines[i];
    if (!line.product || !adjId) {
      setError('Save the adjustment first to get AI cause suggestions.');
      return;
    }
    setAiLoading(l => ({ ...l, [i]: true }));
    try {
      const r = await api.get(`/adjustments/${adjId}/ai_cause/`, { params: { product_id: line.product } });
      setLine(i, 'ai_suggested_cause', r.data.cause);
    } catch { setLine(i, 'ai_suggested_cause', 'Could not get AI suggestion.'); }
    setAiLoading(l => ({ ...l, [i]: false }));
  };

  return (
    <div>
      <div className="ci-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ci-btn-icon" onClick={() => navigate('/adjustments')}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="ci-page-title">{isEdit ? 'Edit Adjustment' : 'New Stock Adjustment'}</h1>
            <div className="ci-page-subtitle">Reconcile physical counts with system records</div>
          </div>
        </div>
        <button className="ci-btn ci-btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : <><CheckCircle size={15} /> Save Adjustment</>}
        </button>
      </div>

      {error && <div className="ci-alert ci-alert-danger">{error}</div>}
      {success && <div className="ci-alert ci-alert-success">{success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '300px 1fr', gap: 24 }}>
        <div className="ci-card" style={{ alignSelf: 'start' }}>
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Adjustment Details</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="ci-form-label">Location *</label>
              <select className="ci-select" value={form.location} onChange={e => setField('location', e.target.value)}>
                <option value="">Select location...</option>
                {locations.map(l => <option key={l.id} value={l.id}>{l.warehouse_name} — {l.code}</option>)}
              </select>
            </div>
            <div>
              <label className="ci-form-label">Adjustment Date</label>
              <input className="ci-input" type="date" value={form.adjustment_date} onChange={e => setField('adjustment_date', e.target.value)} />
            </div>
            <div>
              <label className="ci-form-label">Status</label>
              <select className="ci-select" value={form.status} onChange={e => setField('status', e.target.value)}>
                <option value="DRAFT">DRAFT</option>
                <option value="DONE">DONE</option>
              </select>
            </div>
          </div>
        </div>

        <div className="ci-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700, margin: 0 }}>Product Counts</h3>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={addLine}><Plus size={13} /> Add Product</button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '2fr 90px 90px 80px 1fr 32px', gap: 8, padding: '8px 12px', background: '#F8FAFC', borderRadius: 8, marginBottom: 8 }}>
            {['Product', 'System', 'Counted', 'Diff', 'AI Cause', ''].map(h => (
              <div key={h} style={{ fontSize: 11, fontWeight: 600, color: '#64748B' }}>{h}</div>
            ))}
          </div>

          {lines.map((line, i) => {
            const diff = (line.counted_qty || 0) - (line.system_qty || 0);
            return (
              <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 90px 90px 80px 1fr 32px', gap: 8, padding: '8px 12px', borderBottom: '1px solid #F1F5F9', alignItems: 'start' }}>
                <select className="ci-select" value={line.product} onChange={e => setProduct(i, e.target.value)}>
                  <option value="">Select product...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <div style={{ padding: '9px 0', fontSize: 13, color: '#64748B', fontWeight: 600 }}>
                  {line.system_qty}
                </div>
                <input className="ci-input" type="number" value={line.counted_qty} min={0} onChange={e => setLine(i, 'counted_qty', parseInt(e.target.value) || 0)} />
                <div style={{ padding: '9px 4px', fontSize: 13, fontWeight: 700, color: diff === 0 ? '#64748B' : diff > 0 ? '#059669' : '#EF4444' }}>
                  {diff > 0 ? '+' : ''}{diff}
                </div>
                <div>
                  {line.ai_suggested_cause ? (
                    <div style={{ fontSize: 11, color: '#0F172A', background: '#EFF6FF', padding: '6px 8px', borderRadius: 6, border: '1px solid #BFDBFE' }}>
                      {line.ai_suggested_cause}
                    </div>
                  ) : (
                    <button
                      className="ci-btn ci-btn-sm ci-btn-secondary"
                      onClick={() => getAICause(i)}
                      disabled={aiLoading[i]}
                      style={{ fontSize: 11 }}
                    >
                      <Sparkles size={11} /> {aiLoading[i] ? 'AI...' : 'Get AI Cause'}
                    </button>
                  )}
                </div>
                <button className="ci-btn-icon" style={{ padding: 6, color: '#EF4444' }} onClick={() => removeLine(i)}>
                  <Trash2 size={14} />
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
