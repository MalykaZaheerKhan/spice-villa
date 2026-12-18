// client/src/pages/staff/Profile.jsx
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import useAuth from '../../hooks/useAuth';

function Profile() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <div className="col-12 col-md-3 col-lg-2 p-0">
          <StaffSidebar
            role={role}
            onLogout={() => {
              if (typeof logout === 'function') logout();
              navigate('/login');
            }}
          />
        </div>

        <main className="col-12 col-md-9 col-lg-10 p-4">
          <h2 className="mb-1">
            Staff <span className="sv-accent">Profile</span>
          </h2>
          <p className="small sv-muted mb-4">Your active staff account details and role permissions.</p>

          <div className="card sv-card p-4" style={{ maxWidth: 520 }}>
            <div className="mb-3">
              <small className="sv-muted">Name</small>
              <div className="fw-semibold fs-5">{user?.name || 'Spice Villa Staff'}</div>
            </div>
            <div className="mb-3">
              <small className="sv-muted">Email</small>
              <div className="fw-semibold">{user?.email || 'staff@spicevilla.pk'}</div>
            </div>
            <div className="mb-4">
              <small className="sv-muted">Role</small>
              <div>
                <span className="sv-status sv-status-saffron text-capitalize">{role}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn sv-btn-outline rounded-pill px-4"
              onClick={() => {
                if (typeof logout === 'function') logout();
                navigate('/login');
              }}
            >
              Log Out
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Profile;