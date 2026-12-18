// Navbar.jsx - public website navigation (transparent, blends with the hero behind it)
import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import logo from '../../assets/logo/logo.png';

// ---------- 1. Links (edit here to add/remove pages) ----------
const links = [
  { to: '/', label: 'Home' },
  { to: '/menu', label: 'Menu' },
  { to: '/reserve', label: 'Reserve' },
  { to: '/login', label: 'Login' },

];

function Navbar() {
  // open = is the mobile menu expanded?
  const [open, setOpen] = useState(false);

  return (
    <nav className="navbar navbar-expand-lg sv-nav">
      <div className="container">
        {/* ---------- 2. Logo ---------- */}
        <Link className="navbar-brand" to="/">
          <img src={logo} alt="Spice Villa" height="84" />
        </Link>

        {/* ---------- 3. Mobile toggle button ---------- */}
        <button className="navbar-toggler" type="button" onClick={() => setOpen(!open)}>
          <span className="navbar-toggler-icon"></span>
        </button>

        {/* ---------- 4. Links + Order button ---------- */}
        <div className={`collapse navbar-collapse ${open ? 'show' : ''}`}>
          <ul className="navbar-nav mx-lg-auto gap-lg-3">
            {links.map((item) => (
              <li className="nav-item" key={item.to}>
                {/* NavLink adds the class "active" automatically for the current page */}
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  className="nav-link"
                  onClick={() => setOpen(false)}
                >
                  {item.label}
                </NavLink>
              </li>
            ))}
          </ul>
          <Link to="/menu" className="btn sv-btn rounded-pill px-4 mt-2 mt-lg-0">
            Order Online
          </Link>
        </div>
      </div>
    </nav>
  );
}

export default Navbar;