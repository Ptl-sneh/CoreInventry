import React, { useState, useEffect } from 'react';
import { Outlet, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import StockMindPanel from './StockMindPanel';
import api from '../api/axios';
import {
  LayoutDashboard, Package, ArrowDownToLine, Truck, ArrowLeftRight,
  SlidersHorizontal, History, Warehouse, Zap, LogOut, User,
  Bell, Settings, ChevronRight
} from 'lucide-react';

const navItems = [
  { label: 'Overview', items: [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard', exact: true },
    { to: '/pulse', icon: Zap, label: 'Pulse Alerts', badge: true },
  ]},
  { label: 'Inventory', items: [
    { to: '/products', icon: Package, label: 'Products' },
    { to: '/history', icon: History, label: 'Move History' },
  ]},
  { label: 'Operations', items: [
    { to: '/receipts', icon: ArrowDownToLine, label: 'Receipts' },
    { to: '/deliveries', icon: Truck, label: 'Deliveries' },
    { to: '/transfers', icon: ArrowLeftRight, label: 'Transfers' },
    { to: '/adjustments', icon: SlidersHorizontal, label: 'Adjustments' },
  ]},
  { label: 'Settings', items: [
    { to: '/warehouses', icon: Warehouse, label: 'Warehouses' },
  ]},
];

export default function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [unreadAlerts, setUnreadAlerts] = useState(0);
  const [stockmindOpen, setStockmindOpen] = useState(false);

  useEffect(() => {
    api.get('/pulse-alerts/?unread=true').then(r => {
      setUnreadAlerts(r.data.count || r.data.results?.length || 0);
    }).catch(() => {});
  }, [location.pathname]);

  const getPageTitle = () => {
    const p = location.pathname;
    if (p === '/') return 'Dashboard';
    if (p.startsWith('/products')) return 'Products';
    if (p.startsWith('/receipts')) return 'Receipts';
    if (p.startsWith('/deliveries')) return 'Deliveries';
    if (p.startsWith('/transfers')) return 'Internal Transfers';
    if (p.startsWith('/adjustments')) return 'Stock Adjustments';
    if (p === '/history') return 'Move History';
    if (p === '/warehouses') return 'Warehouses & Locations';
    if (p === '/pulse') return 'Pulse Alerts';
    return 'CoreInventory';
  };

  return (
    <div style={{ display: 'flex' }}>
      {/* Sidebar */}
      <aside className="ci-sidebar">
        <div className="ci-sidebar-logo">
          <div className="logo-text">Core<span>Inventory</span></div>
          <div className="logo-sub">AI-Powered IMS</div>
        </div>

        <nav className="ci-nav">
          {navItems.map(section => (
            <div className="ci-nav-section" key={section.label}>
              <div className="ci-nav-section-label">{section.label}</div>
              {section.items.map(item => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.exact}
                  className={({ isActive }) => `ci-nav-link${isActive ? ' active' : ''}`}
                >
                  <item.icon className="nav-icon" />
                  {item.label}
                  {item.badge && unreadAlerts > 0 && (
                    <span className="nav-badge">{unreadAlerts}</span>
                  )}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="ci-sidebar-footer">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div style={{
              width: 36, height: 36, borderRadius: '50%',
              background: 'linear-gradient(135deg, #1A56DB, #06B6D4)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              color: '#fff', fontWeight: 700, fontSize: 14, flexShrink: 0
            }}>
              {user?.first_name?.[0] || user?.username?.[0] || 'U'}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: '#fff', truncate: true }}>
                {user?.first_name || user?.username}
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>
                {user?.role}
              </div>
            </div>
          </div>
          <button className="ci-nav-link" onClick={() => { logout(); navigate('/login'); }}>
            <LogOut className="nav-icon" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="ci-main">
        <header className="ci-topbar">
          <div>
            <div className="ci-topbar-title">{getPageTitle()}</div>
          </div>
          <div className="ci-topbar-actions">
            <button
              className="ci-btn-icon"
              title="Pulse Alerts"
              onClick={() => navigate('/pulse')}
              style={{ position: 'relative' }}
            >
              <Bell size={18} />
              {unreadAlerts > 0 && (
                <span style={{
                  position: 'absolute', top: -4, right: -4,
                  background: '#EF4444', color: '#fff', borderRadius: '50%',
                  width: 16, height: 16, fontSize: 9, fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center'
                }}>{unreadAlerts}</span>
              )}
            </button>
          </div>
        </header>

        <div className="ci-content">
          <Outlet />
        </div>
      </main>

      {/* StockMind FAB */}
      <button
        className="stockmind-fab"
        onClick={() => setStockmindOpen(o => !o)}
        title="Ask StockMind AI"
      >
        {stockmindOpen ? '✕' : '🤖'}
      </button>

      {stockmindOpen && (
        <StockMindPanel
          onClose={() => setStockmindOpen(false)}
          pageContext={getPageTitle()}
        />
      )}
    </div>
  );
}
