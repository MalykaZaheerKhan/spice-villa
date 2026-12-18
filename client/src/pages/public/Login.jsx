// client/src/pages/public/Login.jsx
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo/logo.png';
import { loginUser } from '../../api/auth';
import useAuth from '../../hooks/useAuth';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!form.email.trim() || !form.password) {
      setError('Please enter your staff email and password.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginUser({
        email: form.email.trim(),
        password: form.password,
      });

      if (!data?.token || !data?.user) {
        throw new Error('Invalid response from server.');
      }

      login(data.user, data.token);

      const destination = location.state?.from?.pathname || '/staff/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      setError(
        err.response?.data?.message || err.message || 'Unable to sign in.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-vh-100 d-flex align-items-center justify-content-center py-5">
      <div className="container" style={{ maxWidth: 440 }}>
        <div className="sv-form-card p-4 p-md-5 shadow">
          <div className="text-center mb-4">
            <img src={logo} alt="Spice Villa" height="84" />
            <h3 className="mt-3 mb-1">
              Staff <span className="sv-accent">Portal</span>
            </h3>
            <p className="small sv-muted mb-0">
              Sign in with your Receptionist or Administrator account.
            </p>
          </div>

          {error && (
            <div className="alert alert-danger py-2 small" role="alert">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate>
            <div className="mb-3">
              <label className="form-label small fw-medium" htmlFor="staffEmail">
                Email Address
              </label>
              <input
                id="staffEmail"
                type="email"
                className="form-control"
                placeholder="staff@spicevilla.pk"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                disabled={loading}
              />
            </div>

            <div className="mb-4">
              <label className="form-label small fw-medium" htmlFor="staffPassword">
                Password
              </label>
              <input
                id="staffPassword"
                type="password"
                className="form-control"
                placeholder="Enter password"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                disabled={loading}
              />
            </div>

            <button
              type="submit"
              className="btn sv-btn w-100 rounded-pill py-2"
              disabled={loading}
            >
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <div className="text-center mt-4">
            <Link to="/" className="small sv-muted text-decoration-none">
              &larr; Back to Public Website
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

export default Login;