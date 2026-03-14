import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../api/axios';
import SmartScanModal from '../components/SmartScanModal';
import { ArrowLeft, Plus, Trash2, Upload, Camera, CheckCircle } from 'lucide-react';

export default function ReceiptForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({ supplier_name: '', supplier_contact: '', scheduled_date: '', status: 'DRAFT', notes: '' });
  const [lines, setLines] = useState([{ product: '', quantity_expected: 0, quantity_received: 0, destination_location: '' }]);
  const [products, setProducts] = useState([]);
  const [locations, setLocations] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showScan, setShowScan] = useState(false);
  const [scanningLineIdx, setScanningLineIdx] = useState(null);
  const [ocrLoading, setOcrLoading] = useState(false);

  useEffect(() => {
    Promise.all([api.get('/products/'), api.get('/locations/')]).then(([p, l]) => {
      setProducts(p.data.results || p.data);
      setLocations(l.data.results || l.data);
    });
    if (isEdit) {
      api.get(`/receipts/${id}/`).then(r => {
        const d = r.data;
        setForm({ supplier_name: d.supplier_name, supplier_contact: d.supplier_contact || '', scheduled_date: d.scheduled_date || '', status: d.status, notes: d.notes || '' });
        setLines(d.lines?.map(l => ({
          product: l.product, quantity_expected: l.quantity_expected,
          quantity_received: l.quantity_received, destination_location: l.destination_location || ''
        })) || [{ product: '', quantity_expected: 0, quantity_received: 0, destination_location: '' }]);
      });
    }
  }, [id]);

  const setField = (k, v) => setForm(f => ({ ...f, [k]: v }));
  const setLine = (i, k, v) => setLines(ls => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  const addLine = () => setLines(ls => [...ls, { product: '', quantity_expected: 0, quantity_received: 0, destination_location: '' }]);
  const removeLine = i => setLines(ls => ls.filter((_, idx) => idx !== i));

  const save = async () => {
    setSaving(true); setError(''); setSuccess('');
    try {
      const payload = { ...form, lines: lines.filter(l => l.product) };
      if (isEdit) await api.put(`/receipts/${id}/`, payload);
      else await api.post('/receipts/', payload);
      setSuccess('Receipt saved successfully!');
      setTimeout(() => navigate('/receipts'), 1200);
    } catch (err) {
      setError(JSON.stringify(err.response?.data || 'Error saving'));
    } finally { setSaving(false); }
  };

  const handleInvoiceOCR = async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setOcrLoading(true);
    const reader = new FileReader();
    reader.onload = async ev => {
      try {
        const { data } = await api.post('/ai/invoice-ocr/', { image: ev.target.result });
        if (data.supplier_name) setField('supplier_name', data.supplier_name);
        if (data.invoice_date) setField('scheduled_date', data.invoice_date);
        if (data.lines?.length) {
          const newLines = data.lines.map(l => {
            const matched = products.find(p => p.name.toLowerCase().includes(l.product_name?.toLowerCase() || ''));
            return { product: matched?.id || '', quantity_expected: l.quantity || 0, quantity_received: l.quantity || 0, destination_location: '' };
          });
          setLines(newLines);
          setSuccess(`Invoice OCR: Extracted ${newLines.length} line(s). Unmatched products may need manual selection.`);
        }
      } catch { setError('Invoice OCR failed. Please fill in manually.'); }
      setOcrLoading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleScanResult = (result, lineIdx) => {
    const matched = products.find(p =>
      p.name.toLowerCase().includes((result.product_name || '').toLowerCase()) ||
      p.sku.toLowerCase().includes((result.suggested_sku || '').toLowerCase())
    );
    if (matched) setLine(lineIdx, 'product', matched.id);
  };

  return (
    <div>
      <div className="ci-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ci-btn-icon" onClick={() => navigate('/receipts')}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="ci-page-title">{isEdit ? `Edit Receipt` : 'New Receipt'}</h1>
            <div className="ci-page-subtitle">Incoming goods from supplier</div>
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <label className="ci-btn ci-btn-secondary" style={{ cursor: 'pointer' }}>
            <Upload size={15} /> {ocrLoading ? 'Reading...' : 'Invoice OCR'}
            <input type="file" accept="image/*" onChange={handleInvoiceOCR} style={{ display: 'none' }} />
          </label>
          <button className="ci-btn ci-btn-primary" onClick={save} disabled={saving}>
            {saving ? 'Saving...' : <><CheckCircle size={15} /> Save Receipt</>}
          </button>
        </div>
      </div>

      {error && <div className="ci-alert ci-alert-danger">{error}</div>}
      {success && <div className="ci-alert ci-alert-success">{success}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
        <div className="ci-card">
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Supplier Details</h3>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <label className="ci-form-label">Supplier Name *</label>
              <input className="ci-input" value={form.supplier_name} onChange={e => setField('supplier_name', e.target.value)} placeholder="Sharma Metals" required />
            </div>
            <div>
              <label className="ci-form-label">Supplier Contact</label>
              <input className="ci-input" value={form.supplier_contact} onChange={e => setField('supplier_contact', e.target.value)} placeholder="email or phone" />
            </div>
            <div>
              <label className="ci-form-label">Scheduled Date</label>
              <input className="ci-input" type="date" value={form.scheduled_date} onChange={e => setField('scheduled_date', e.target.value)} />
            </div>
            <div>
              <label className="ci-form-label">Status</label>
              <select className="ci-select" value={form.status} onChange={e => setField('status', e.target.value)}>
                {['DRAFT','WAITING','READY','DONE','CANCELED'].map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <div>
              <label className="ci-form-label">Notes</label>
              <textarea className="ci-textarea" rows={3} value={form.notes} onChange={e => setField('notes', e.target.value)} placeholder="Any notes..." />
            </div>
          </div>
        </div>

        <div className="ci-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <h3 style={{ fontWeight: 700, margin: 0 }}>Line Items</h3>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={addLine}><Plus size={13} /> Add Line</button>
          </div>
          {lines.map((line, i) => (
            <div key={i} className="line-item-row" style={{ gridTemplateColumns: '1fr 80px 80px 1fr 32px' }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Product</div>
                <div style={{ display: 'flex', gap: 4 }}>
                  <select
                    className="ci-select"
                    value={line.product}
                    onChange={e => setLine(i, 'product', e.target.value)}
                  >
                    <option value="">Select...</option>
                    {products.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                  <button
                    className="ci-btn-icon"
                    title="SmartScan"
                    onClick={() => { setScanningLineIdx(i); setShowScan(true); }}
                    style={{ padding: 6, flexShrink: 0 }}
                  ><Camera size={14} /></button>
                </div>
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Expected</div>
                <input className="ci-input" type="number" value={line.quantity_expected} min={0} onChange={e => setLine(i, 'quantity_expected', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Received</div>
                <input className="ci-input" type="number" value={line.quantity_received} min={0} onChange={e => setLine(i, 'quantity_received', parseInt(e.target.value) || 0)} />
              </div>
              <div>
                <div style={{ fontSize: 11, fontWeight: 600, color: '#64748B', marginBottom: 4 }}>Destination</div>
                <select className="ci-select" value={line.destination_location} onChange={e => setLine(i, 'destination_location', e.target.value)}>
                  <option value="">Select location...</option>
                  {locations.map(l => <option key={l.id} value={l.id}>{l.warehouse_name} — {l.code}</option>)}
                </select>
              </div>
              <button className="ci-btn-icon" style={{ padding: 6, color: '#EF4444' }} onClick={() => removeLine(i)}>
                <Trash2 size={14} />
              </button>
            </div>
          ))}
        </div>
      </div>

      {showScan && (
        <SmartScanModal
          mode="identify"
          onConfirm={result => handleScanResult(result, scanningLineIdx)}
          onClose={() => setShowScan(false)}
        />
      )}
    </div>
  );
}
