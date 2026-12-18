// client/src/pages/staff/MenuManagement.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import { getMenuItems, toggleDishAvailability } from '../../api/menu';
import useAuth from '../../hooks/useAuth';
import formatPrice from '../../utils/formatPrice';

function MenuManagement() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'admin';

  const [dishes, setDishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchDishes = useCallback(async () => {
    try {
      const data = await getMenuItems();
      setDishes(Array.isArray(data) ? data : []);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to load menu items.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getMenuItems()
      .then((data) => {
        if (!cancelled) setDishes(Array.isArray(data) ? data : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setMessage({
            type: 'danger',
            text: err.response?.data?.message || 'Failed to load menu items.',
          });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleToggleAvailability = async (dish) => {
    setTogglingId(dish.id);
    setMessage({ type: '', text: '' });
    try {
      const updated = await toggleDishAvailability(dish.id, !dish.is_available);
      setMessage({
        type: 'success',
        text: `"${dish.name}" is now ${updated.is_available ? 'Available' : 'Unavailable'} on the public menu.`,
      });
      await fetchDishes();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not update dish availability.',
      });
    } finally {
      setTogglingId(null);
    }
  };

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
            Menu &amp; <span className="sv-accent">Availability</span>
          </h2>
          <p className="small sv-muted mb-4">
            Toggle dish availability in real time. Changes reflect immediately on the public menu
            without affecting already placed orders.
          </p>

          {message.text && (
            <div className={`alert alert-${message.type} small`}>{message.text}</div>
          )}

          <div className="card sv-card p-3">
            {loading ? (
              <p className="sv-muted mb-0">Loading menu items...</p>
            ) : dishes.length === 0 ? (
              <p className="sv-muted mb-0">No menu items found.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small mb-0">
                  <thead>
                    <tr>
                      <th>Dish</th>
                      <th>Category</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {dishes.map((dish) => (
                      <tr key={dish.id}>
                        <td>
                          <div className="fw-semibold">{dish.name}</div>
                          {dish.description && (
                            <small className="sv-muted">{dish.description}</small>
                          )}
                        </td>
                        <td>{dish.category}</td>
                        <td className="fw-semibold">{formatPrice(dish.price)}</td>
                        <td>
                          <span
                            className={`sv-status ${
                              dish.is_available ? 'sv-status-green' : 'sv-status-red'
                            }`}
                          >
                            {dish.is_available ? 'Available' : 'Unavailable'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-sm sv-btn-outline rounded-pill px-3"
                            disabled={togglingId === dish.id}
                            onClick={() => handleToggleAvailability(dish)}
                          >
                            {togglingId === dish.id
                              ? 'Updating...'
                              : dish.is_available
                              ? 'Mark Unavailable'
                              : 'Mark Available'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

export default MenuManagement;
