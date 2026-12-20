// client/src/pages/public/Login.jsx
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import logo from '../../assets/logo/logo.png';
import { loginUser } from '../../api/auth';
import useAuth from '../../hooks/useAuth';
import { isValidEmail } from '../../utils/validators';

function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAuth();

  const [form, setForm] = useState({ email: '', password: '' });
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const validate = () => {
    const errors = {};
    const trimmedEmail = form.email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!isValidEmail(trimmedEmail)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (!form.password) {
      errors.password = 'Password is required.';
    } else if (!form.password.trim()) {
      errors.password = 'Password cannot contain only spaces.';
    } else if (form.password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    setError('');

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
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
                className={`form-control ${fieldErrors.email ? 'is-invalid' : ''}`}
                placeholder="staff@spicevilla.pk"
                value={form.email}
                onChange={(e) => {
                  setForm({ ...form, email: e.target.value });
                  if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: '' });
                }}
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.email)}
              />
              {fieldErrors.email && (
                <div className="invalid-feedback">{fieldErrors.email}</div>
              )}
            </div>

            <div className="mb-4">
              <label className="form-label small fw-medium" htmlFor="staffPassword">
                Password
              </label>
              <input
                id="staffPassword"
                type="password"
                className={`form-control ${fieldErrors.password ? 'is-invalid' : ''}`}
                placeholder="Enter password"
                value={form.password}
                onChange={(e) => {
                  setForm({ ...form, password: e.target.value });
                  if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: '' });
                }}
                disabled={loading}
                aria-invalid={Boolean(fieldErrors.password)}
              />
              {fieldErrors.password && (
                <div className="invalid-feedback">{fieldErrors.password}</div>
              )}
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
