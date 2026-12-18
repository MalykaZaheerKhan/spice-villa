// client/src/routes/ProtectedRoute.jsx
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';

function ProtectedRoute({ allowedRoles }) {
  const location = useLocation();
  const { user, token } = useAuth();

  const activeToken = token || localStorage.getItem('sv_token');
  const activeUser =
    user ||
    (() => {
      try {
        return JSON.parse(localStorage.getItem('sv_user') || 'null');
      } catch {
        return null;
      }
    })();

  // Not logged in -> send to Staff Login
  if (!activeToken || !activeUser) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Role restriction check (e.g. admin-only routes)
  if (allowedRoles && !allowedRoles.includes(activeUser.role)) {
    return <Navigate to="/staff/dashboard" replace />;
  }

  return <Outlet />;
}

export default ProtectedRoute;