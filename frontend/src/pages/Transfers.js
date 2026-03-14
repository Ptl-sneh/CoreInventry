import React from 'react';
import OperationList from '../components/OperationList';
import api from '../api/axios';

function StatusBadge({ status }) {
  return <span className={`ci-badge ci-badge-${status?.toLowerCase()}`}>{status}</span>;
}

function getRow(item, navigate, reload) {
  const validate = async e => {
    e.stopPropagation();
    if (!window.confirm('Validate transfer? Stock locations will be updated.')) return;
    try { await api.post(`/transfers/${item.id}/validate/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  const cancel = async e => {
    e.stopPropagation();
    if (!window.confirm('Cancel this transfer?')) return;
    try { await api.post(`/transfers/${item.id}/cancel/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  return (
    <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/transfers/${item.id}/edit`)}>
      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>TRF-{String(item.id).padStart(4,'0')}</td>
      <td>
        <span style={{ fontWeight: 600 }}>{item.from_location_name}</span>
        <span style={{ color: '#94A3B8', margin: '0 6px' }}>→</span>
        <span style={{ fontWeight: 600 }}>{item.to_location_name}</span>
      </td>
      <td style={{ color: '#64748B', fontSize: 12 }}>{item.from_warehouse} → {item.to_warehouse}</td>
      <td>{item.lines?.length ?? '—'} lines</td>
      <td>{item.scheduled_date || '—'}</td>
      <td><StatusBadge status={item.status} /></td>
      <td style={{ color: '#64748B', fontSize: 12 }}>{new Date(item.created_at).toLocaleDateString()}</td>
      <td onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}>
        {item.status !== 'DONE' && item.status !== 'CANCELED' && (
          <>
            <button className="ci-btn ci-btn-sm ci-btn-success" onClick={validate}>Validate</button>
            <button className="ci-btn ci-btn-sm ci-btn-danger" onClick={cancel}>Cancel</button>
          </>
        )}
        <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={e => { e.stopPropagation(); navigate(`/transfers/${item.id}/edit`); }}>Edit</button>
      </td>
    </tr>
  );
}

export default function Transfers() {
  return (
    <OperationList
      endpoint="/transfers/"
      title="Transfers"
      subtitle="Internal stock movements between locations"
      newPath="/transfers/new"
      columns={['Ref #', 'Route', 'Warehouses', 'Lines', 'Scheduled', 'Status', 'Created', 'Actions']}
      getRow={getRow}
    />
  );
}
