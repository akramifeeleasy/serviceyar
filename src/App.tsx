import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from './state/AppProvider';
import Login from './pages/Login';
import Setup from './pages/Setup';
import Dashboard from './pages/Dashboard';
import Customers from './pages/Customers';
import CustomerProfile from './pages/CustomerProfile';
import ServiceForm from './pages/ServiceForm';
import Services from './pages/Services';
import InvoicePage from './pages/InvoicePage';
import Finance from './pages/Finance';
import Reminders from './pages/Reminders';
import Settings from './pages/Settings';
import Upgrade from './pages/Upgrade';
import { loadDB } from './lib/db';

function BottomNav() {
  const nav = useNavigate();
  const loc = useLocation();
  const items = [
    { path: '/', ico: '🏠', label: 'خانه' },
    { path: '/customers', ico: '👥', label: 'مشتریان' },
    { path: '/services', ico: '🧰', label: 'سرویس‌ها' },
    { path: '/finance', ico: '💰', label: 'مالی' },
    { path: '/settings', ico: '⚙️', label: 'تنظیمات' },
  ];
  const hidden = ['/service/new', '/service/edit', '/login', '/setup', '/invoice'];
  if (hidden.some((h) => loc.pathname.startsWith(h))) return null;
  return (
    <nav className="bottom-nav">
      {items.map((it) => {
        const active = it.path === '/' ? loc.pathname === '/' : loc.pathname.startsWith(it.path);
        return (
          <button key={it.path} className={`nav-item ${active ? 'active' : ''}`} onClick={() => nav(it.path)}>
            <span className="ico">{it.ico}</span>
            {it.label}
          </button>
        );
      })}
    </nav>
  );
}

export default function App() {
  const { db } = useApp();
  const user = db.user;
  return (
    <div className="shell">
      {!user ? (
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/setup" element={<Setup />} />
          <Route path="*" element={<Navigate to="/login" replace />} />
        </Routes>
      ) : !user.full_name ? (
        <Routes>
          <Route path="/setup" element={<Setup />} />
          <Route path="*" element={<Navigate to="/setup" replace />} />
        </Routes>
      ) : (
        <>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/customers" element={<Customers />} />
            <Route path="/customer/:id" element={<CustomerProfile />} />
            <Route path="/service/new" element={<ServiceForm />} />
            <Route path="/service/edit/:id" element={<ServiceForm />} />
            <Route path="/services" element={<Services />} />
            <Route path="/invoice/:serviceId" element={<InvoicePage />} />
            <Route path="/finance" element={<Finance />} />
            <Route path="/reminders" element={<Reminders />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/upgrade" element={<Upgrade />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
          <BottomNav />
        </>
      )}
    </div>
  );
}
