import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { Zap, RefreshCw, CheckCheck, Clock, AlertTriangle, TrendingDown, ShoppingCart } from 'lucide-react';

const ALERT_META = {
  STOCKOUT:     { icon: TrendingDown, label: 'Stockout Prediction', color: '#EF4444', bg: '#FEF2F2' },
  ANOMALY:      { icon: AlertTriangle, label: 'Anomaly Detected',   color: '#D97706', bg: '#FFFBEB' },
  PO_SUGGESTION:{ icon: ShoppingCart, label: 'PO Suggestion',       color: '#1A56DB', bg: '#EFF6FF' },
};

function AlertCard({ alert, onRead, onCreatePO }) {
  const meta = ALERT_META[alert.alert_type] || ALERT_META.ANOMALY;
  const Icon = meta.icon;

  return (
    <div style={{
      background: alert.is_read ? '#fff' : meta.bg,
      border: `1px solid ${alert.is_read ? '#E2E8F0' : meta.color + '40'}`,
      borderRadius: 12,
      padding: '16px 20px',
      display: 'flex',
      gap: 16,
      alignItems: 'flex-start',
      marginBottom: 10,
      transition: 'all 0.2s ease',
      opacity: alert.is_read ? 0.65 : 1,
    }}>
      <div style={{
        width: 40, height: 40, borderRadius: 10,
        background: meta.bg, border: `1px solid ${meta.color}40`,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        flexShrink: 0,
      }}>
        <Icon size={18} color={meta.color} />
      </div>

      <div style={{ flex: 1 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: meta.color, textTransform: 'uppercase', letterSpacing: '0.5px' }}>
            {meta.label}
          </span>
          <span className={`ci-badge ci-badge-${alert.severity?.toLowerCase()}`}>{alert.severity}</span>
          {!alert.is_read && (
            <span style={{ width: 7, height: 7, borderRadius: '50%', background: meta.color, display: 'inline-block' }} />
          )}
        </div>
        <div style={{ fontSize: 14, fontWeight: 600, color: '#0F172A', marginBottom: 4 }}>
          {alert.product_name}
          {alert.product_sku && (
            <span style={{ fontSize: 11, color: '#94A3B8', fontFamily: 'var(--font-mono)', marginLeft: 8 }}>
              {alert.product_sku}
            </span>
          )}
        </div>
        <div style={{ fontSize: 13, color: '#475569', lineHeight: 1.5 }}>{alert.message}</div>
        {alert.days_remaining !== null && alert.days_remaining !== undefined && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 12, fontWeight: 700, color: alert.days_remaining <= 3 ? '#EF4444' : '#D97706' }}>
            <Clock size={12} />
            {alert.days_remaining === 0 ? 'OUT OF STOCK NOW' : `${alert.days_remaining} day(s) until stockout`}
          </div>
        )}
        <div style={{ fontSize: 11, color: '#94A3B8', marginTop: 6 }}>
          {new Date(alert.created_at).toLocaleString()}
          {alert.location_name && ` · ${alert.location_name}`}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
        {alert.alert_type === 'PO_SUGGESTION' && (
          <button
            className="ci-btn ci-btn-sm ci-btn-primary"
            onClick={() => onCreatePO(alert)}
          >
            Create PO
          </button>
        )}
        {!alert.is_read && (
          <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={() => onRead(alert.id)}>
            Mark Read
          </button>
        )}
      </div>
    </div>
  );
}

export default function PulseAlerts() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [typeFilter, setTypeFilter] = useState('');
  const [pulseRunning, setPulseRunning] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const r = await api.get('/pulse-alerts/');
      setAlerts(r.data.results || r.data);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const markRead = async (id) => {
    await api.post(`/pulse-alerts/${id}/mark_read/`);
    setAlerts(a => a.map(al => al.id === id ? { ...al, is_read: true } : al));
  };

  const markAllRead = async () => {
    await api.post('/pulse-alerts/mark_all_read/');
    setAlerts(a => a.map(al => ({ ...al, is_read: true })));
  };

  const runPulse = async () => {
    setPulseRunning(true);
    try { await api.post('/pulse/run/'); await load(); }
    catch {}
    setPulseRunning(false);
  };

  const createPO = (alert) => {
    navigate('/receipts/new', {
      state: { prefill: { supplier_name: alert.product_name + ' — Reorder', notes: alert.message } }
    });
  };

  const filtered = typeFilter ? alerts.filter(a => a.alert_type === typeFilter) : alerts;
  const unread = alerts.filter(a => !a.is_read).length;

  const grouped = {
    HIGH:   filtered.filter(a => a.severity === 'HIGH'),
    MEDIUM: filtered.filter(a => a.severity === 'MEDIUM'),
    LOW:    filtered.filter(a => a.severity === 'LOW'),
  };

  return (
    <div>
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">Pulse Alerts</h1>
          <div className="ci-page-subtitle">
            {alerts.length} total · {unread} unread
          </div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {unread > 0 && (
            <button className="ci-btn ci-btn-secondary" onClick={markAllRead}>
              <CheckCheck size={15} /> Mark All Read
            </button>
          )}
          <button className="ci-btn ci-btn-secondary" onClick={runPulse} disabled={pulseRunning}>
            <RefreshCw size={15} /> {pulseRunning ? 'Running Engine...' : 'Run Pulse Engine'}
          </button>
        </div>
      </div>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Total Alerts', value: alerts.length, color: '#1A56DB', bg: '#EFF6FF' },
          { label: 'High Severity', value: alerts.filter(a => a.severity === 'HIGH').length, color: '#EF4444', bg: '#FEF2F2' },
          { label: 'Stockout Risks', value: alerts.filter(a => a.alert_type === 'STOCKOUT').length, color: '#D97706', bg: '#FFFBEB' },
          { label: 'PO Suggestions', value: alerts.filter(a => a.alert_type === 'PO_SUGGESTION').length, color: '#059669', bg: '#F0FDF4' },
        ].map(({ label, value, color, bg }) => (
          <div key={label} className="ci-card" style={{ padding: '16px 20px', display: 'flex', gap: 12, alignItems: 'center' }}>
            <div style={{ fontSize: 24, fontWeight: 800, color }}>{value}</div>
            <div style={{ fontSize: 12, color: '#64748B', fontWeight: 600 }}>{label}</div>
          </div>
        ))}
      </div>

      {/* Filter tabs */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
        {[
          { label: 'All', value: '' },
          { label: 'Stockout', value: 'STOCKOUT' },
          { label: 'Anomalies', value: 'ANOMALY' },
          { label: 'PO Suggestions', value: 'PO_SUGGESTION' },
        ].map(({ label, value }) => (
          <button
            key={value}
            onClick={() => setTypeFilter(value)}
            style={{
              padding: '7px 16px', borderRadius: 8, border: '1.5px solid',
              borderColor: typeFilter === value ? '#1A56DB' : '#E2E8F0',
              background: typeFilter === value ? '#EFF6FF' : '#fff',
              color: typeFilter === value ? '#1A56DB' : '#64748B',
              fontWeight: 600, fontSize: 13, cursor: 'pointer',
              fontFamily: 'var(--font-main)',
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="ci-loading"><div className="ci-spinner" /><span>Loading alerts...</span></div>
      ) : filtered.length === 0 ? (
        <div className="ci-card ci-empty">
          <Zap size={48} style={{ opacity: 0.3, marginBottom: 12 }} />
          <div style={{ fontWeight: 600 }}>No alerts</div>
          <div style={{ fontSize: 13, color: '#94A3B8', marginTop: 4 }}>
            Run the Pulse Engine to generate fresh alerts based on current stock.
          </div>
        </div>
      ) : (
        <>
          {grouped.HIGH.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#EF4444', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#EF4444', display: 'inline-block' }} />
                High Priority ({grouped.HIGH.length})
              </div>
              {grouped.HIGH.map(a => <AlertCard key={a.id} alert={a} onRead={markRead} onCreatePO={createPO} />)}
            </div>
          )}
          {grouped.MEDIUM.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#D97706', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#D97706', display: 'inline-block' }} />
                Medium Priority ({grouped.MEDIUM.length})
              </div>
              {grouped.MEDIUM.map(a => <AlertCard key={a.id} alert={a} onRead={markRead} onCreatePO={createPO} />)}
            </div>
          )}
          {grouped.LOW.length > 0 && (
            <div>
              <div style={{ fontSize: 12, fontWeight: 700, color: '#059669', letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#059669', display: 'inline-block' }} />
                Low Priority ({grouped.LOW.length})
              </div>
              {grouped.LOW.map(a => <AlertCard key={a.id} alert={a} onRead={markRead} onCreatePO={createPO} />)}
            </div>
          )}
        </>
      )}
    </div>
  );
}
