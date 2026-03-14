import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search } from 'lucide-react';
import api from '../api/axios';

export default function OperationList({ endpoint, title, subtitle, newPath, columns, getRow, statusOptions }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const params = {};
      if (search) params.search = search;
      if (statusFilter) params.status = statusFilter;
      const r = await api.get(endpoint, { params });
      setItems(r.data.results || r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, [search, statusFilter]);

  return (
    <div>
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">{title}</h1>
          <div className="ci-page-subtitle">{subtitle}</div>
        </div>
        <button className="ci-btn ci-btn-primary" onClick={() => navigate(newPath)}>
          <Plus size={15} /> New {title.replace(/s$/, '')}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 12, marginBottom: 20, flexWrap: 'wrap' }}>
        <div className="ci-search-bar">
          <Search size={15} color="#94A3B8" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder={`Search ${title.toLowerCase()}...`} />
        </div>
        <select className="ci-select" style={{ width: 160 }} value={statusFilter} onChange={e => setStatusFilter(e.target.value)}>
          <option value="">All Status</option>
          {(statusOptions || ['DRAFT','WAITING','READY','DONE','CANCELED']).map(s => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {loading ? (
        <div className="ci-loading"><div className="ci-spinner" /><span>Loading...</span></div>
      ) : items.length === 0 ? (
        <div className="ci-card ci-empty">
          <div style={{ fontSize: 14 }}>No {title.toLowerCase()} found</div>
        </div>
      ) : (
        <div className="ci-table-wrap">
          <table className="ci-table">
            <thead>
              <tr>{columns.map(c => <th key={c}>{c}</th>)}</tr>
            </thead>
            <tbody>
              {items.map(item => getRow(item, navigate, load))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
