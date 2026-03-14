import React from 'react';
import OperationList from '../components/OperationList';
import api from '../api/axios';

function StatusBadge({ status }) {
  return <span className={`ci-badge ci-badge-${status?.toLowerCase()}`}>{status}</span>;
}

function getRow(item, navigate, reload) {
  const validate = async e => {
    e.stopPropagation();
    if (!window.confirm('Validate adjustment? Stock will be updated to counted quantities.')) return;
    try { await api.post(`/adjustments/${item.id}/validate/`); reload(); } catch(err) { alert(err.response?.data?.error || 'Error'); }
  };
  return (
    <tr key={item.id} style={{ cursor: 'pointer' }} onClick={() => navigate(`/adjustments/${item.id}/edit`)}>
      <td style={{ fontFamily: 'var(--font-mono)', fontSize: 13 }}>ADJ-{String(item.id).padStart(4,'0')}</td>
      <td style={{ fontWeight: 600 }}>{item.location_name} <span style={{ color: '#94A3B8', fontSize: 12 }}>({item.warehouse_name})</span></td>
      <td>{item.adjustment_date}</td>
      <td>{item.lines?.length ?? '—'} lines</td>
      <td>
        {item.lines?.reduce((sum, l) => sum + Math.abs((l.counted_qty || 0) - (l.system_qty || 0)), 0) || 0}
      </td>
      <td><StatusBadge status={item.status} /></td>
      <td onClick={e => e.stopPropagation()} style={{ display: 'flex', gap: 6 }}>
        {item.status !== 'DONE' && (
          <button className="ci-btn ci-btn-sm ci-btn-success" onClick={validate}>Validate</button>
        )}
        <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={e => { e.stopPropagation(); navigate(`/adjustments/${item.id}/edit`); }}>Edit</button>
      </td>
    </tr>
  );
}

export default function Adjustments() {
  return (
    <OperationList
      endpoint="/adjustments/"
      title="Adjustments"
      subtitle="Reconcile physical counts with system records"
      newPath="/adjustments/new"
      columns={['Ref #', 'Location', 'Date', 'Lines', 'Total Diff', 'Status', 'Actions']}
      statusOptions={['DRAFT', 'DONE']}
      getRow={getRow}
    />
  );
}
