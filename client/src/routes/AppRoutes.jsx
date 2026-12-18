// client/src/routes/AppRoutes.jsx
import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ProtectedRoute from './ProtectedRoute';

// Public pages (4)
import Home from '../pages/public/Home';
import Menu from '../pages/public/Menu';
import Reserve from '../pages/public/Reserve';
import Checkout from '../pages/public/Checkout';

// Staff pages
import Login from '../pages/public/Login';
import Dashboard from '../pages/staff/Dashboard';
import Order from '../pages/staff/Order';
import Reservations from '../pages/staff/Reservations';
import Tables from '../pages/staff/Tables';
import MenuManagement from '../pages/staff/MenuManagement';
import Billing from '../pages/staff/Billing';
import Profile from '../pages/staff/Profile';

// Public shell: transparent navbar on Home (over hero), solid navbar on inner pages
function PublicLayout() {
  const { pathname } = useLocation();
  const isHome = pathname === '/';

  return (
    <div className="d-flex flex-column min-vh-100">
      <div className={isHome ? '' : 'sv-nav-solid'}>
        <Navbar />
      </div>
      <main className="flex-grow-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}

function AppRoutes() {
  return (
    <Routes>
      {/* ---------- Public Routes ---------- */}
      <Route element={<PublicLayout />}>
        <Route path="/" element={<Home />} />
        <Route path="/menu" element={<Menu />} />
        <Route path="/reserve" element={<Reserve />} />
        <Route path="/checkout" element={<Checkout />} />
            <Route path="/login" element={<Login />} />

      </Route>

      {/* ---------- Staff Auth ---------- */}
      <Route path="/staff/login" element={<Navigate to="/login" replace />} />

      {/* ---------- Protected Staff Routes ---------- */}
      <Route element={<ProtectedRoute allowedRoles={['receptionist', 'admin']} />}>
        <Route path="/staff/dashboard" element={<Dashboard />} />
        <Route path="/staff/orders" element={<Order />} />
        <Route path="/staff/reservations" element={<Reservations />} />
        <Route path="/staff/tables" element={<Tables />} />
        <Route path="/staff/billing" element={<Billing />} />
        <Route path="/staff/profile" element={<Profile />} />
      </Route>

      {/* ---------- Admin-Only Routes ---------- */}
      <Route element={<ProtectedRoute allowedRoles={['admin']} />}>
        <Route path="/staff/menu" element={<MenuManagement />} />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default AppRoutes;