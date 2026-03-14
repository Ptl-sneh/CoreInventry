import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import { ArrowLeft, Plus, Trash2, CheckCircle } from 'lucide-react';

export default function DeliveryForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({ customer_ref: '', status: 'DRAFT', source_warehouse: '', notes: '' });
  const [lines, setLines] = useState([{ product: '', quantity_ordered: 0, source_location: '' }]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [locations, setLocations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    Promise.all([api.get('/products/'), api.get('/warehouses/'), api.get('/locations/')]).then(([p, w, l]) => {
      setProducts(p.data.results || p.data);
      setWarehouses(w.data.results || w.data);
      setLocations(l.data.results || l.data);
    });
    if (isEdit) {
      api.get(`/deliveries/${id}/`).then(r => {
        const d = r.data;
        setForm({ customer_ref: d.customer_ref, status: d.status, source_warehouse: d.source_warehouse || '', notes: d.notes || '' });
        setLines(d.lines?.map(l => ({ product: l.product, quantity_ordered: l.quantity_ordered, source_location: l.source_location || '' })) || [{ product: '', quantity_ordered: 0, source_location: '' }]);
      });
    }
  }, [id]);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setLine = (i, k, v) => setLines(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  const addLine = () => setLines(ls => [...ls, { product: '', quantity_ordered: 0, source_location: '' }]);
  const removeLine = i => setLines(ls => ls.filter((_, idx) => idx !== i));

  const filteredLocs = form.source_warehouse
    ? locations.filter(l => String(l.warehouse) === String(form.source_warehouse))
    : locations;

  const save = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { ...form, lines: lines.filter(l => l.product) };
      if (isEdit) await api.put(`/deliveries/${id}/`, payload);
      else await api.post('/deliveries/', payload);
      setSuccess('Delivery order saved!');
      setTimeout(() => navigate('/deliveries'), 1200);
    } catch (err) {
      setError(JSON.stringify(err.response?.data || 'Error'));
    } finally { setSaving(false); }
  };

  return (
    <div>
      <div className="ci-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ci-btn-icon" onClick={() => navigate('/deliveries')}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="ci-page-title">{isEdit ? 'Edit Delivery Order' : 'New Delivery Order'}</h1>
            <div className="ci-page-subtitle">Outgoing goods</div>
          </div>
        </div>
        <button className="ci-btn ci-btn-primary" onClick={save} disabled={saving}>
          {saving ? 'Saving...' : <><CheckCircle size={15} /> Save Order</>}
        </button>
      </div>

      {error && <div className="ci-alert ci-alert-danger">{error}</div>}
      {success && <div className="ci-alert ci-alert-success">{success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.5fr', gap: 24 }}>
        <div className="ci-card">
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Order Details</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="ci-form-label">Customer / Reference *</label>
              <input className="ci-input" value={form.customer_ref} onChange={e => setField('customer_ref', e.target.value)} placeholder="Customer name or order #" required />
            </div>
            <div>
              <label className="ci-form-label">Source Warehouse</label>
              <select className="ci-select" value={form.source_warehouse} onChange={e => setField('source_warehouse', e.target.value)}>
                <option value="">Select warehouse...</option>
                {warehouses.map(w => <option key={w.id} value={w.id}>{w.name}</option>)}
              </select>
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
            <h3 style={{ fontWeight: 700, margin: 0 }}>Line Items</h3>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={addLine}><Plus size={13} /> Add Line</button>
          </div>
          {lines.map((line, i) => (
            <div key={i} className="line-item-row" style={{ gridTemplateColumns: '1fr 90px 1fr 32px' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Product</div>
                <select className="ci-select" value={line.product} onChange={e => setLine(i, 'product', e.target.value)}>
                  <option value="">Select...</option>
                  {products.map(p => <option key={p.id} value={p.id}>{p.name} (stock: {p.total_stock})</option>)}
                </select>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Qty</div>
                <input className="ci-input" type="number" value={line.quantity_ordered} min={0} onChange={e => setLine(i, 'quantity_ordered', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Source Location</div>
                <select className="ci-select" value={line.source_location} onChange={e => setLine(i, 'source_location', e.target.value)}>
                  <option value="">Select...</option>
                  {filteredLocs.map(l => <option key={l.id} value={l.id}>{l.warehouse_name} — {l.code}</option>)}
                </select>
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
