import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import SmartScanModal from '../components/SmartScanModal';
import { Plus, Search, Camera, Package } from 'lucide-react';

function StockBadge({ status }) {
  const map = { in_stock: ['In Stock', 'in-stock'], low_stock: ['Low Stock', 'low-stock'], out_of_stock: ['Out of Stock', 'out-of-stock'] };
  const [label, cls] = map[status] || ['Unknown', 'draft'];
  return <span className={`ci-badge ci-badge-${cls}`}>{label}</span>;
}

export default function ProductList() {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [showScan, setShowScan] = useState(false);
  const [newProduct, setNewProduct] = useState(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [form, setForm] = useState({ name: '', sku: '', category: '', uom: 'Units', reorder_min: 10, reorder_qty: 50, preferred_supplier: '' });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([
        api.get('/products/', { params: { search, category: catFilter } }),
        api.get('/categories/'),
      ]);
      setProducts(p.data.results || p.data);
      setCategories(c.data.results || c.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, catFilter]);

  const handleScanResult = (result) => {
    setForm(f => ({
      ...f,
      name: result.product_name || '',
      suggested_sku: result.suggested_sku || '',
      uom: result.uom || 'Units',
    }));
    const matchedCat = categories.find(c => c.name.toLowerCase().includes((result.category || '').toLowerCase()));
    if (matchedCat) setForm(f => ({ ...f, category: matchedCat.id }));
    setShowNewForm(true);
  };

  const saveProduct = async e => {
    e.preventDefault();
    setSaving(true); setError('');
    try {
      await api.post('/products/', form);
      setShowNewForm(false);
      setForm({ name: '', sku: '', category: '', uom: 'Units', reorder_min: 10, reorder_qty: 50, preferred_supplier: '' });
      load();
    } catch (err) {
      setError(JSON.stringify(err.response?.data || 'Error saving product'));
    } finally { setSaving(false); }
  };

  const set = (k, v) => setForm(f => ({ ...f, [k]: v }));

  return (
    <div>
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">Products</h1>
          <div className="ci-page-subtitle">{products.length} products in inventory</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="ci-btn ci-btn-secondary" onClick={() => setShowScan(true)}>
            <Camera size={15} /> SmartScan
          </button>
          <button className="ci-btn ci-btn-primary" onClick={() => setShowNewForm(true)}>
            <Plus size={15} /> New Product
          </button>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div className="ci-search-bar">
          <Search size={15} color="#94A3B8" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by name or SKU..." />
        </div>
        <select className="ci-select" style={{ width: 180 }} value={catFilter} onChange={e => setCatFilter(e.target.value)}>
          <option value="">All Categories</option>
          {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      </div>

      {/* New Product Form */}
      {showNewForm && (
        <div className="ci-card" style={{ marginBottom: 24, border: '2px solid #1A56DB' }}>
          <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 16, display: 'flex', justifyContent: 'space-between' }}>
            New Product
            <button onClick={() => setShowNewForm(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 18 }}>✕</button>
          </div>
          {error && <div className="ci-alert ci-alert-danger">{error}</div>}
          <form onSubmit={saveProduct}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginBottom: 12 }}>
              <div>
                <label className="ci-form-label">Name *</label>
                <input className="ci-input" value={form.name} onChange={e => set('name', e.target.value)} required placeholder="Product name" />
              </div>
              <div>
                <label className="ci-form-label">SKU (leave blank to auto-generate)</label>
                <input className="ci-input" value={form.sku} onChange={e => set('sku', e.target.value)} placeholder="SKU-XXXXXXXX" />
              </div>
              <div>
                <label className="ci-form-label">Category</label>
                <select className="ci-select" value={form.category} onChange={e => set('category', e.target.value)}>
                  <option value="">None</option>
                  {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="ci-form-label">Unit of Measure</label>
                <input className="ci-input" value={form.uom} onChange={e => set('uom', e.target.value)} placeholder="Units / Kg / Liters" />
              </div>
              <div>
                <label className="ci-form-label">Reorder Min</label>
                <input className="ci-input" type="number" value={form.reorder_min} onChange={e => set('reorder_min', parseInt(e.target.value))} />
              </div>
              <div>
                <label className="ci-form-label">Reorder Qty</label>
                <input className="ci-input" type="number" value={form.reorder_qty} onChange={e => set('reorder_qty', parseInt(e.target.value))} />
              </div>
              <div>
                <label className="ci-form-label">Preferred Supplier</label>
                <input className="ci-input" value={form.preferred_supplier} onChange={e => set('preferred_supplier', e.target.value)} placeholder="Supplier name" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button type="button" className="ci-btn ci-btn-secondary" onClick={() => setShowNewForm(false)}>Cancel</button>
              <button type="submit" className="ci-btn ci-btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Product'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Table */}
      {loading ? (
        <div className="ci-loading"><div className="ci-spinner" /><span>Loading products...</span></div>
      ) : products.length === 0 ? (
        <div className="ci-card ci-empty">
          <Package size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
          <div>No products found</div>
        </div>
      ) : (
        <div className="ci-table-wrap">
          <table className="ci-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>SKU</th>
                <th>Category</th>
                <th>UOM</th>
                <th>Total Stock</th>
                <th>Status</th>
                <th>Reorder Min</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map(p => (
                <tr key={p.id}>
                  <td><span style={{ fontWeight: 600, color: '#0F172A' }}>{p.name}</span></td>
                  <td><span className="ci-tag" style={{ background: '#F1F5F9', color: '#475569' }}>{p.sku}</span></td>
                  <td>
                    {p.category_name ? (
                      <span className="ci-badge" style={{ background: p.category_color + '22', color: p.category_color }}>
                        {p.category_name}
                      </span>
                    ) : '—'}
                  </td>
                  <td style={{ color: '#64748B' }}>{p.uom}</td>
                  <td style={{ fontWeight: 700 }}>{p.total_stock}</td>
                  <td><StockBadge status={p.stock_status} /></td>
                  <td style={{ color: '#64748B' }}>{p.reorder_min}</td>
                  <td>
                    <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={() => navigate(`/products/${p.id}`)}>
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {showScan && (
        <SmartScanModal
          mode="identify"
          onConfirm={handleScanResult}
          onClose={() => setShowScan(false)}
        />
      )}
    </div>
  );
}
