// StaffSidebar.jsx - side menu for the staff panel (Receptionist + Administrator)
import { NavLink } from 'react-router-dom';
import logo from '../../assets/logo/logo.png';

// ---------- 1. Menu items ----------
// adminOnly: true  -> shown only to the Administrator
const items = [
  { to: '/staff/dashboard', label: 'Dashboard' },
  { to: '/staff/orders', label: 'Orders' },
  { to: '/staff/reservations', label: 'Reservations / Reception' },
  { to: '/staff/tables', label: 'Tables' },
  { to: '/staff/menu', label: 'Menu & Prices', adminOnly: true },
  { to: '/staff/billing', label: 'Billing' },
  { to: '/staff/profile', label: 'Profile' },
];

// role: 'receptionist' or 'admin'   |   onLogout: function that logs the user out
function StaffSidebar({ role = 'receptionist', onLogout }) {
  // hide the admin-only items from the receptionist
  const visible = items.filter((item) => !item.adminOnly || role === 'admin');

  return (
    <aside className="sv-sidebar d-flex flex-column h-100">
      {/* ---------- 2. Logo ---------- */}
      <div className="p-3 text-center sv-sidebar-top">
        <img src={logo} alt="Spice Villa" className="img-fluid" style={{ maxHeight: 80 }} />
      </div>

      {/* ---------- 3. Links ---------- */}
      <nav className="nav flex-column py-3">
        {visible.map((item) => (
          <NavLink key={item.to} to={item.to} className="nav-link">
            {item.label}
          </NavLink>
        ))}
      </nav>

      {/* ---------- 4. User + logout ---------- */}
      <div className="mt-auto p-3 small">
        <div className="sv-muted">Logged in as</div>
        <strong className="sv-accent text-capitalize">{role}</strong>
        <button className="btn sv-btn-outline btn-sm rounded-pill w-100 mt-3" onClick={onLogout}>
          Log out
        </button>
      </div>
    </aside>
  );
}

export default StaffSidebar;