import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { ArrowLeft, Package } from 'lucide-react';

export default function ProductDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [moves, setMoves] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get(`/products/${id}/`),
      api.get(`/stock-moves/`, { params: { product: id } }),
    ]).then(([p, m]) => {
      setProduct(p.data);
      setMoves(m.data.results || m.data);
    }).finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="ci-loading"><div className="ci-spinner" /></div>;
  if (!product) return <div className="ci-alert ci-alert-danger">Product not found.</div>;

  const MOVE_COLORS = { RECEIPT: '#10B981', DELIVERY: '#EF4444', TRANSFER: '#6366F1', ADJUSTMENT: '#F59E0B' };

  return (
    <div>
      <div className="ci-page-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <button className="ci-btn-icon" onClick={() => navigate('/products')}><ArrowLeft size={16} /></button>
          <div>
            <h1 className="ci-page-title">{product.name}</h1>
            <div className="ci-page-subtitle">SKU: {product.sku}</div>
          </div>
        </div>
        <span className={`ci-badge ci-badge-${product.stock_status?.replace('_', '-')}`} style={{ fontSize: 13 }}>
          {product.stock_status?.replace('_', ' ')}
        </span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
        <div className="ci-card">
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Product Info</h3>
          {[
            ['Category', product.category_name || '—'],
            ['Unit of Measure', product.uom],
            ['Total Stock', `${product.total_stock} ${product.uom}`],
            ['Reorder Min', product.reorder_min],
            ['Reorder Qty', product.reorder_qty],
            ['Preferred Supplier', product.preferred_supplier || '—'],
          ].map(([k, v]) => (
            <div key={k} style={{ display: 'flex', padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
              <span style={{ flex: 1, fontSize: 13, color: '#64748B', fontWeight: 600 }}>{k}</span>
              <span style={{ fontSize: 13, color: '#0F172A', fontWeight: 500 }}>{v}</span>
            </div>
          ))}
        </div>

        <div className="ci-card">
          <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Stock by Location</h3>
          {product.stock_levels?.length === 0 ? (
            <div className="ci-empty" style={{ padding: '20px' }}>No stock recorded</div>
          ) : (
            product.stock_levels?.map(sl => (
              <div key={sl.id} style={{ display: 'flex', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid #F1F5F9' }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{sl.location_name || sl.location_code}</div>
                  <div style={{ fontSize: 11, color: '#94A3B8' }}>{sl.warehouse_name}</div>
                </div>
                <span style={{ fontWeight: 700, color: sl.quantity === 0 ? '#EF4444' : sl.quantity < 20 ? '#D97706' : '#059669' }}>
                  {sl.quantity} {product.uom}
                </span>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="ci-card">
        <h3 style={{ fontWeight: 700, marginBottom: 16 }}>Move History</h3>
        {moves.length === 0 ? (
          <div className="ci-empty">No moves recorded for this product.</div>
        ) : (
          <div className="ci-table-wrap" style={{ border: 'none' }}>
            <table className="ci-table">
              <thead>
                <tr><th>Type</th><th>Quantity</th><th>From</th><th>To</th><th>Date</th><th>Note</th></tr>
              </thead>
              <tbody>
                {moves.slice(0, 20).map(m => (
                  <tr key={m.id}>
                    <td>
                      <span style={{ background: MOVE_COLORS[m.move_type] + '18', color: MOVE_COLORS[m.move_type], padding: '2px 8px', borderRadius: 4, fontSize: 11, fontWeight: 700 }}>
                        {m.move_type}
                      </span>
                    </td>
                    <td style={{ fontWeight: 600 }}>{m.quantity}</td>
                    <td style={{ color: '#64748B' }}>{m.from_location_name || '—'}</td>
                    <td style={{ color: '#64748B' }}>{m.to_location_name || '—'}</td>
                    <td style={{ color: '#64748B' }}>{new Date(m.timestamp).toLocaleString()}</td>
                    <td style={{ color: '#64748B', fontSize: 12 }}>{m.note || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
