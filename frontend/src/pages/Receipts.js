import React from 'react';
import OperationList from '../components/OperationList';
import api from '../api/axios';

function StatusBadge({ status }) {
  return <span className={`ci-badge ci-badge-${status?.toLowerCase()}`}>{status}</span>;
}

function getRow(item, navigate, reload) {
  const validate = async (e) => {
    e.stopPropagation();
    if (!window.confirm('Validate this receipt? Stock will be updated.')) return;
    try { await api.post(`/receipts/${item.id}/validate/`); reload(); }
    catch (err) { alert(err.response?.data?.error || 'Error'); }
  };
  const cancel = async (e) => {
    e.stopPropagation();
    if (!window.confirm('Cancel this receipt?')) return;
    try { await api.post(`/receipts/${item.id}/cancel/`); reload(); }
    catch (err) { alert(err.response?.data?.error || 'Error'); }
  };
  return (
    <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/receipts/${item.id}/edit`)}>
      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>REC-{String(item.id).padStart(4,'0')}</td>
      <td style={{ fontWeight: 600 }}>{item.supplier_name}</td>
      <td>{item.scheduled_date || '—'}</td>
      <td>{item.lines?.length ?? '—'} lines</td>
      <td><StatusBadge status={item.status} /></td>
      <td style={{ color: '#64748B', fontSize: 12 }}>{new Date(item.created_at).toLocaleDateString()}</td>
      <td onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}>
        {item.status !== 'DONE' && item.status !== 'CANCELED' && (
          <>
            <button className="ci-btn ci-btn-sm ci-btn-success" onClick={validate}>Validate</button>
            <button className="ci-btn ci-btn-sm ci-btn-danger" onClick={cancel}>Cancel</button>
          </>
        )}
        <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={e => { e.stopPropagation(); navigate(`/receipts/${item.id}/edit`); }}>Edit</button>
      </td>
    </tr>
  );
}

export default function Receipts() {
  return (
    <OperationList
      endpoint="/receipts/"
      title="Receipts"
      subtitle="Incoming goods from suppliers"
      newPath="/receipts/new"
      columns={['Ref #', 'Supplier', 'Scheduled', 'Lines', 'Status', 'Created', 'Actions']}
      getRow={getRow}
    />
  );
}
