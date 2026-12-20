// client/src/pages/staff/MenuManagement.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import {
  getMenuItems,
  getMenuCategories,
  createMenuItem,
  updateMenuItem,
  toggleDishAvailability,
  deleteMenuItem,
} from '../../api/menu';
import useAuth from '../../hooks/useAuth';
import formatPrice from '../../utils/formatPrice';

const EMPTY_FORM = {
  category_id: '',
  name: '',
  description: '',
  price: '',
  image: '',
  is_available: true,
};

function MenuManagement() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'admin';

  const [dishes, setDishes] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchData = useCallback(async () => {
    try {
      const [menuData, catData] = await Promise.all([getMenuItems(), getMenuCategories()]);
      const cats = Array.isArray(catData) ? catData : [];
      setDishes(Array.isArray(menuData) ? menuData : []);
      setCategories(cats);
      setForm((prev) =>
        prev.category_id || !cats[0] ? prev : { ...prev, category_id: String(cats[0].id) }
      );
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
    Promise.all([getMenuItems(), getMenuCategories()])
      .then(([menuData, catData]) => {
        if (cancelled) return;
        const cats = Array.isArray(catData) ? catData : [];
        setDishes(Array.isArray(menuData) ? menuData : []);
        setCategories(cats);
        if (cats[0]) {
          setForm((prev) => ({ ...prev, category_id: String(cats[0].id) }));
        }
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

  const resetForm = () => {
    setEditingId(null);
    setForm({
      ...EMPTY_FORM,
      category_id: categories[0] ? String(categories[0].id) : '',
    });
  };

  const handleEdit = (dish) => {
    setEditingId(dish.id);
    setMessage({ type: '', text: '' });
    setForm({
      category_id: String(dish.category_id || categories[0]?.id || ''),
      name: dish.name || '',
      description: dish.description || '',
      price: String(dish.price ?? ''),
      image: dish.image || '',
      is_available: Boolean(dish.is_available),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    const trimmedName = form.name.trim();
    const numericPrice = Number(form.price);
    if (!trimmedName || trimmedName.length < 2) {
      setMessage({ type: 'danger', text: 'Dish name must be at least 2 characters.' });
      return;
    }
    if (!form.category_id) {
      setMessage({ type: 'danger', text: 'Please select a category.' });
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      setMessage({ type: 'danger', text: 'Price must be a valid positive number greater than 0.' });
      return;
    }

    const payload = {
      category_id: Number(form.category_id),
      name: trimmedName,
      description: form.description.trim() || null,
      price: numericPrice,
      image: form.image.trim() || null,
      is_available: Boolean(form.is_available),
    };

    setSaving(true);
    setMessage({ type: '', text: '' });
    try {
      if (editingId) {
        await updateMenuItem(editingId, payload);
        setMessage({ type: 'success', text: `"${trimmedName}" updated successfully.` });
      } else {
        await createMenuItem(payload);
        setMessage({ type: 'success', text: `"${trimmedName}" added to the menu.` });
      }
      resetForm();
      await fetchData();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not save menu item.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (dish) => {
    setTogglingId(dish.id);
    setMessage({ type: '', text: '' });
    try {
      const updated = await toggleDishAvailability(dish.id, !dish.is_available);
      setMessage({
        type: 'success',
        text: `"${dish.name}" is now ${updated.is_available ? 'Available' : 'Unavailable'} on the public menu.`,
      });
      await fetchData();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not update dish availability.',
      });
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (dish) => {
    if (!window.confirm(`Delete "${dish.name}" from the menu?`)) return;

    setDeletingId(dish.id);
    setMessage({ type: '', text: '' });
    try {
      await deleteMenuItem(dish.id);
      if (editingId === dish.id) resetForm();
      setMessage({ type: 'success', text: `"${dish.name}" deleted from the menu.` });
      await fetchData();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Could not delete menu item.',
      });
    } finally {
      setDeletingId(null);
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
            Menu &amp; <span className="sv-accent">Prices</span>
          </h2>
          <p className="small sv-muted mb-4">
            Add new dishes, update details and prices, toggle availability, or delete unused items.
            Changes reflect immediately on the public menu without affecting past orders.
          </p>

          {message.text && (
            <div className={`alert alert-${message.type} small`}>{message.text}</div>
          )}

          {/* Add / Edit Menu Item Form */}
          <div className="card sv-card p-3 p-md-4 mb-4">
            <div className="d-flex justify-content-between align-items-center mb-3">
              <h5 className="mb-0">{editingId ? 'Edit Menu Item' : 'Add Menu Item'}</h5>
              {editingId && (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                  onClick={resetForm}
                  disabled={saving}
                >
                  Cancel Edit
                </button>
              )}
            </div>

            <form onSubmit={handleSubmit}>
              <div className="row g-3">
                <div className="col-12 col-md-4">
                  <label className="form-label small fw-medium" htmlFor="menuName">
                    Dish Name
                  </label>
                  <input
                    id="menuName"
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="e.g. Chicken Tikka"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    disabled={saving}
                    required
                  />
                </div>

                <div className="col-12 col-md-3">
                  <label className="form-label small fw-medium" htmlFor="menuCategory">
                    Category
                  </label>
                  <select
                    id="menuCategory"
                    className="form-select form-select-sm"
                    value={form.category_id}
                    onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                    disabled={saving}
                    required
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="col-12 col-md-2">
                  <label className="form-label small fw-medium" htmlFor="menuPrice">
                    Price (Rs.)
                  </label>
                  <input
                    id="menuPrice"
                    type="number"
                    min="1"
                    step="1"
                    className="form-control form-control-sm"
                    placeholder="950"
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    disabled={saving}
                    required
                  />
                </div>

                <div className="col-12 col-md-3">
                  <label className="form-label small fw-medium" htmlFor="menuImage">
                    Image Path <span className="sv-muted">(optional)</span>
                  </label>
                  <input
                    id="menuImage"
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="/images/dishes/..."
                    value={form.image}
                    onChange={(e) => setForm({ ...form, image: e.target.value })}
                    disabled={saving}
                  />
                </div>

                <div className="col-12 col-md-9">
                  <label className="form-label small fw-medium" htmlFor="menuDesc">
                    Description <span className="sv-muted">(optional)</span>
                  </label>
                  <input
                    id="menuDesc"
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Short dish description"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    disabled={saving}
                  />
                </div>

                <div className="col-12 col-md-3 d-flex align-items-end justify-content-between gap-2">
                  <div className="form-check mb-1">
                    <input
                      id="menuAvailable"
                      type="checkbox"
                      className="form-check-input"
                      checked={form.is_available}
                      onChange={(e) => setForm({ ...form, is_available: e.target.checked })}
                      disabled={saving}
                    />
                    <label className="form-check-label small" htmlFor="menuAvailable">
                      Available
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="btn btn-sm sv-btn rounded-pill px-4"
                    disabled={saving}
                  >
                    {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Add Dish'}
                  </button>
                </div>
              </div>
            </form>
          </div>

          {/* Menu Items Table */}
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
                      <th>Actions</th>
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
                          <div className="d-flex flex-wrap gap-2">
                            <button
                              type="button"
                              className="btn btn-sm sv-btn-outline rounded-pill px-3"
                              onClick={() => handleEdit(dish)}
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-secondary rounded-pill px-3"
                              disabled={togglingId === dish.id}
                              onClick={() => handleToggleAvailability(dish)}
                            >
                              {togglingId === dish.id
                                ? 'Updating...'
                                : dish.is_available
                                ? 'Mark Unavailable'
                                : 'Mark Available'}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger rounded-pill px-3"
                              disabled={deletingId === dish.id}
                              onClick={() => handleDelete(dish)}
                            >
                              {deletingId === dish.id ? 'Deleting...' : 'Delete'}
                            </button>
                          </div>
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
