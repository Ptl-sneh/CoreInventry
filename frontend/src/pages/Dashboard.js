import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import {
  Package, ArrowDownToLine, Truck, ArrowLeftRight,
  AlertTriangle, XCircle, Zap, RefreshCw, TrendingDown, Clock
} from 'lucide-react';

function KpiCard({ icon: Icon, label, value, color, bg, onClick }) {
  return (
    <div className="ci-kpi-card" style={{ cursor: onClick ? 'pointer' : 'default' }} onClick={onClick}>
      <div className="ci-kpi-icon" style={{ background: bg }}>
        <Icon size={22} color={color} />
      </div>
      <div>
        <div className="ci-kpi-value">{value ?? '—'}</div>
        <div className="ci-kpi-label">{label}</div>
      </div>
    </div>
  );
}

function StatusBadge({ status }) {
  return <span className={`ci-badge ci-badge-${status?.toLowerCase()}`}>{status}</span>;
}

const MOVE_TYPE_COLORS = {
  RECEIPT: '#10B981', DELIVERY: '#EF4444', TRANSFER: '#6366F1', ADJUSTMENT: '#F59E0B'
};

export default function Dashboard() {
  const [kpis, setKpis] = useState(null);
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pulseRunning, setPulseRunning] = useState(false);
  const navigate = useNavigate();

  const load = async () => {
    setLoading(true);
    try {
      const [kpiRes, alertRes] = await Promise.all([
        api.get('/dashboard/kpis/'),
        api.get('/pulse-alerts/?unread=true'),
      ]);
      setKpis(kpiRes.data);
      setAlerts(alertRes.data.results || alertRes.data || []);
    } catch {}
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const runPulse = async () => {
    setPulseRunning(true);
    try {
      await api.post('/pulse/run/');
      await load();
    } catch {}
    setPulseRunning(false);
  };

  if (loading) return <div className="ci-loading"><div className="ci-spinner" /><span>Loading dashboard...</span></div>;

  return (
    <div>
      {/* KPIs */}
      <div className="ci-page-header">
        <div>
          <h1 className="ci-page-title">Inventory Dashboard</h1>
          <div className="ci-page-subtitle">Real-time overview of your operations</div>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button className="ci-btn ci-btn-secondary" onClick={runPulse} disabled={pulseRunning}>
            <Zap size={15} /> {pulseRunning ? 'Running...' : 'Run Pulse Engine'}
          </button>
          <button className="ci-btn ci-btn-secondary" onClick={load}>
            <RefreshCw size={15} /> Refresh
          </button>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16, marginBottom: 28 }}>
        <KpiCard icon={Package} label="Total Products" value={kpis?.total_products} color="#1A56DB" bg="#EFF6FF" onClick={() => navigate('/products')} />
        <KpiCard icon={AlertTriangle} label="Low Stock Items" value={kpis?.low_stock} color="#D97706" bg="#FFFBEB" onClick={() => navigate('/products?stock_status=low_stock')} />
        <KpiCard icon={XCircle} label="Out of Stock" value={kpis?.out_of_stock} color="#EF4444" bg="#FEF2F2" onClick={() => navigate('/products?stock_status=out_of_stock')} />
        <KpiCard icon={ArrowDownToLine} label="Pending Receipts" value={kpis?.pending_receipts} color="#059669" bg="#F0FDF4" onClick={() => navigate('/receipts')} />
        <KpiCard icon={Truck} label="Pending Deliveries" value={kpis?.pending_deliveries} color="#7C3AED" bg="#F5F3FF" onClick={() => navigate('/deliveries')} />
        <KpiCard icon={ArrowLeftRight} label="Scheduled Transfers" value={kpis?.scheduled_transfers} color="#0891B2" bg="#ECFEFF" onClick={() => navigate('/transfers')} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24 }}>
        {/* Pulse Alerts */}
        <div className="ci-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Zap size={18} color="#F59E0B" />
              <span style={{ fontWeight: 700, fontSize: 16 }}>Pulse Alerts</span>
              {alerts.length > 0 && (
                <span className="ci-badge ci-badge-waiting">{alerts.length} unread</span>
              )}
            </div>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={() => navigate('/pulse')}>
              View All
            </button>
          </div>
          {alerts.length === 0 ? (
            <div className="ci-empty">
              <div>✅</div>
              <div style={{ marginTop: 8, fontSize: 14 }}>No active alerts</div>
            </div>
          ) : (
            alerts.slice(0, 4).map(alert => (
              <div key={alert.id} className="pulse-alert-item">
                <div style={{ fontSize: 20 }}>
                  {alert.alert_type === 'STOCKOUT' ? '📉' : alert.alert_type === 'PO_SUGGESTION' ? '📋' : '⚠️'}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#0F172A' }}>{alert.product_name}</div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>{alert.message}</div>
                  {alert.days_remaining !== null && (
                    <div style={{ fontSize: 11, color: '#EF4444', marginTop: 4, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Clock size={11} /> {alert.days_remaining} day(s) remaining
                    </div>
                  )}
                </div>
                <span className={`ci-badge ci-badge-${alert.severity?.toLowerCase()}`}>{alert.severity}</span>
              </div>
            ))
          )}
        </div>

        {/* Recent Moves */}
        <div className="ci-card">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
            <span style={{ fontWeight: 700, fontSize: 16 }}>Recent Stock Moves</span>
            <button className="ci-btn ci-btn-sm ci-btn-secondary" onClick={() => navigate('/history')}>
              Full Ledger
            </button>
          </div>
          {(kpis?.recent_moves || []).length === 0 ? (
            <div className="ci-empty"><div style={{ fontSize: 14 }}>No moves yet</div></div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {(kpis?.recent_moves || []).slice(0, 8).map(move => (
                <div key={move.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 0', borderBottom: '1px solid #F1F5F9' }}>
                  <span style={{
                    background: MOVE_TYPE_COLORS[move.move_type] + '18',
                    color: MOVE_TYPE_COLORS[move.move_type],
                    padding: '2px 8px', borderRadius: 4, fontSize: 10, fontWeight: 700, fontFamily: 'var(--font-mono)', minWidth: 70, textAlign: 'center'
                  }}>{move.move_type}</span>
                  <span style={{ fontSize: 13, color: '#0F172A', flex: 1 }}>{move.product_name}</span>
                  <span style={{ fontSize: 13, fontWeight: 600, color: '#1A56DB' }}>×{move.quantity}</span>
                  <span style={{ fontSize: 11, color: '#94A3B8' }}>{new Date(move.timestamp).toLocaleDateString()}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
