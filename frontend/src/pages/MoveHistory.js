import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { Search, History } from 'lucide-react';

const MOVE_COLORS = {
  RECEIPT: '#10B981', DELIVERY: '#EF4444', TRANSFER: '#6366F1', ADJUSTMENT: '#F59E0B'
};

export default function MoveHistory() {
  const [moves, setMoves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (typeFilter) params.move_type = typeFilter;
      const r = await api.get('/stock-moves/', { params });
      setMoves(r.data.results || r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, typeFilter]);

  return (
    <div>
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">Move History</h1>
          <div className="ci-page-subtitle">Complete stock ledger — every movement logged</div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div className="ci-search-bar">
          <Search size={15} color="#94A3B8" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search by product name or SKU..." />
        </div>
        <select className="ci-select" style={{ width: 160 }} value={typeFilter} onChange={e => setTypeFilter(e.target.value)}>
          <option value="">All Types</option>
          <option value="RECEIPT">Receipts</option>
          <option value="DELIVERY">Deliveries</option>
          <option value="TRANSFER">Transfers</option>
          <option value="ADJUSTMENT">Adjustments</option>
        </select>
      </div>

      {loading ? (
        <div className="ci-loading"><div className="ci-spinner" /><span>Loading ledger...</span></div>
      ) : moves.length === 0 ? (
        <div className="ci-card ci-empty">
          <History size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
          <div>No moves found</div>
        </div>
      ) : (
        <div className="ci-table-wrap">
          <table className="ci-table">
            <thead>
              <tr>
                <th>Type</th>
                <th>Product</th>
                <th>SKU</th>
                <th>Quantity</th>
                <th>From</th>
                <th>To</th>
                <th>Reference</th>
                <th>Note</th>
                <th>Performed By</th>
                <th>Date & Time</th>
              </tr>
            </thead>
            <tbody>
              {moves.map(m => (
                <tr key={m.id}>
                  <td>
                    <span style={{
                      background: MOVE_COLORS[m.move_type] + '18',
                      color: MOVE_COLORS[m.move_type],
                      padding: '3px 10px', borderRadius: 4,
                      fontSize: 11, fontWeight: 700, fontFamily: 'var(--font-mono)'
                    }}>{m.move_type}</span>
                  </td>
                  <td style={{ fontWeight: 600, color: '#0F172A' }}>{m.product_name}</td>
                  <td>
                    <span className="ci-tag" style={{ background: '#F1F5F9', color: '#475569', fontSize: 11 }}>
                      {m.product_sku}
                    </span>
                  </td>
                  <td style={{ fontWeight: 700, color: '#1A56DB' }}>{m.quantity}</td>
                  <td style={{ color: '#64748B', fontSize: 13 }}>{m.from_location_name || '—'}</td>
                  <td style={{ color: '#64748B', fontSize: 13 }}>{m.to_location_name || '—'}</td>
                  <td>
                    <span className="ci-tag" style={{ background: '#EFF6FF', color: '#1A56DB', fontSize: 11 }}>
                      {m.operation_ref || '—'}
                    </span>
                  </td>
                  <td style={{ color: '#64748B', fontSize: 12, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {m.note || '—'}
                  </td>
                  <td style={{ color: '#64748B', fontSize: 12 }}>{m.performed_by_name || '—'}</td>
                  <td style={{ color: '#64748B', fontSize: 12, whiteSpace: 'nowrap' }}>
                    {new Date(m.timestamp).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
