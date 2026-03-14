import React from 'react';
import OperationList from '../components/OperationList';
import api from '../api/axios';

function StatusBadge({ status }) {
  return <span className={`ci-badge ci-badge-${status?.toLowerCase()}`}>{status}</span>;
}

function getRow(item, navigate, reload) {
  const pick = async e => {
    e.stopPropagation();
    try { await api.post(`/deliveries/${item.id}/pick/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  const pack = async e => {
    e.stopPropagation();
    try { await api.post(`/deliveries/${item.id}/pack/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  const validate = async e => {
    e.stopPropagation();
    if (!window.confirm('Validate? Stock will be deducted.')) return;
    try { await api.post(`/deliveries/${item.id}/validate/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  const cancel = async e => {
    e.stopPropagation();
    if (!window.confirm('Cancel this delivery?')) return;
    try { await api.post(`/deliveries/${item.id}/cancel/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };

  const allPicked = item.lines?.every(l => l.is_picked);
  const allPacked = item.lines?.every(l => l.is_packed);

  return (
    <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/deliveries/${item.id}/edit`)}>
      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>DEL-{String(item.id).padStart(4,'0')}</td>
      <td style={{ fontWeight: 600 }}>{item.customer_ref}</td>
      <td>{item.source_warehouse_name || '—'}</td>
      <td>{item.lines?.length ?? '—'} lines</td>
      <td>
        <div style={{ display: 'flex', gap: 4, flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: 4 }}>
            <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: allPicked ? '#F0FDF4' : '#F1F5F9', color: allPicked ? '#059669' : '#64748B', fontWeight: 600 }}>
              {allPicked ? '✓ Picked' : 'Pick'}
            </span>
            <span style={{ fontSize: 10, padding: '1px 6px', borderRadius: 4, background: allPacked ? '#F0FDF4' : '#F1F5F9', color: allPacked ? '#059669' : '#64748B', fontWeight: 600 }}>
              {allPacked ? '✓ Packed' : 'Pack'}
            </span>
          </div>
        </div>
      </td>
      <td><StatusBadge status={item.status} /></td>
      <td style={{ color: '#64748B', fontSize: 12 }}>{new Date(item.created_at).toLocaleDateString()}</td>
      <td onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
        {item.status !== 'DONE' && item.status !== 'CANCELED' && (
          <>
            {!allPicked && <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={pick}>Pick</button>}
            {allPicked && !allPacked && <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={pack}>Pack</button>}
            {allPacked && <button className="ci-btn ci-btn-sm ci-btn-success" onClick={validate}>Validate</button>}
            <button className="ci-btn ci-btn-sm ci-btn-danger" onClick={cancel}>Cancel</button>
          </>
        )}
        <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={e => { e.stopPropagation(); navigate(`/deliveries/${item.id}/edit`); }}>Edit</button>
      </td>
    </tr>
  );
}

export default function Deliveries() {
  return (
    <OperationList
      endpoint="/deliveries/"
      title="Deliveries"
      subtitle="Outgoing goods to customers"
      newPath="/deliveries/new"
      columns={['Ref #', 'Customer', 'Warehouse', 'Lines', 'Progress', 'Status', 'Created', 'Actions']}
      getRow={getRow}
    />
  );
}
