// Footer.jsx - public website footer
import { Link } from 'react-router-dom';
import logo from '../../assets/logo/logo.png';

function Footer() {
  return (
    <footer className="sv-footer py-5">
      <div className="container">
        <div className="row g-4">
          {/* ---------- 1. Brand ---------- */}
          <div className="col-12 col-md-4">
            <img src={logo} alt="Spice Villa" height="100" />
            <p className="small mt-2">
              BBQ &amp; Tikka, traditional Karahi, Chinese &amp; family dining in Farid Town, Sahiwal.
            </p>
          </div>

          {/* ---------- 2. Quick links ---------- */}
          <div className="col-6 col-md-4">
            <h6 className="sv-accent">Quick Links</h6>
            <ul className="list-unstyled small">
              <li><Link to="/menu">Menu</Link></li>
              <li><Link to="/reserve">Reserve</Link></li>
              <li><Link to="/checkout">Checkout</Link></li>
              <li><Link to="/login">Staff Portal</Link></li>
            </ul>
          </div>

          {/* ---------- 3. Visit us ---------- */}
          <div className="col-6 col-md-4">
            <h6 className="sv-accent">Visit Us</h6>
            <p className="small mb-0">
              Main Masjid Shuhada Road, Farid Town, Sahiwal<br />
              0309-4556000<br />
              Daily: 12:00 PM &ndash; 12:00 AM
            </p>
          </div>
        </div>

        <hr />
        <p className="small text-center mb-0">&copy; Spice Villa. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default Footer;