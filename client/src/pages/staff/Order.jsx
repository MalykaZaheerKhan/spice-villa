// client/src/pages/staff/Order.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import OrderRow from '../../components/staff/OrderRow';
import { getOrders, updateOrderPayment } from '../../api/orders';
import useAuth from '../../hooks/useAuth';
import usePolling from '../../hooks/usePolling';
import formatPrice from '../../utils/formatPrice';

function normalizeOrder(o) {
  return {
    ...o,
    orderId: o.order_id,
    createdAt: o.created_at,
    fulfilment: o.fulfilment_type || o.order_source || 'Pickup',
    customerName: o.customer_name || (o.table_code ? `Table ${o.table_code}` : 'Guest'),
    phone: o.customer_phone || '—',
    total: Number(o.total_amount || 0),
    paymentStatus: o.payment_status,
    cancelReason: o.cancel_reason || '',
    cancelledAt: o.cancelled_at || null,
    cancelledByName: o.cancelled_by_name || '',
    status: o.payment_status === 'Cancelled' ? 'Cancelled' : 'Received',
    items: (Array.isArray(o.items) ? o.items : []).map((item) => ({
      name: item.item_name,
      quantity: item.quantity,
      price: Number(item.unit_price || 0),
    })),
  };
}

function Orders() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  const [orders, setOrders] = useState([]);
  const [filter, setFilter] = useState('Received'); // 'All' | 'Received' | 'Cancelled'
  const [selectedOrderId, setSelectedOrderId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [showCancelBox, setShowCancelBox] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [updating, setUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    try {
      const data = await getOrders();
      const normalized = (Array.isArray(data) ? data : []).map(normalizeOrder);
      setOrders(normalized);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load orders queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getOrders()
      .then((data) => {
        if (cancelled) return;
        setOrders((Array.isArray(data) ? data : []).map(normalizeOrder));
        setError('');
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load orders queue.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  usePolling(fetchOrders, 5000);

  const selectedOrder = orders.find((o) => o.orderId === selectedOrderId) || null;

  const handleCancelOrder = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !cancelReason.trim() || updating) return;

    setUpdating(true);
    setError('');
    try {
      await updateOrderPayment(selectedOrder.orderId, {
        payment_status: 'Cancelled',
        cancel_reason: cancelReason.trim(),
      });
      setShowCancelBox(false);
      setCancelReason('');
      await fetchOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to cancel order.');
    } finally {
      setUpdating(false);
    }
  };

  const handleMarkPaid = async () => {
    if (!selectedOrder || updating) return;
    setUpdating(true);
    setError('');
    try {
      await updateOrderPayment(selectedOrder.orderId, { payment_status: 'Paid' });
      await fetchOrders();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to update payment status.');
    } finally {
      setUpdating(false);
    }
  };

  const visibleOrders =
    filter === 'All' ? orders : orders.filter((o) => o.status === filter);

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
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
              <h2 className="mb-1">
                Orders <span className="sv-accent">Queue</span>
              </h2>
              <p className="small sv-muted mb-0">
                Auto-refreshes every 5 seconds with snapshotted item prices.
              </p>
            </div>

            <div className="d-flex gap-2 mt-2 mt-md-0">
              {['Received', 'Cancelled', 'All'].map((status) => (
                <button
                  key={status}
                  type="button"
                  className={`sv-pill ${filter === status ? 'sv-pill-on' : ''}`}
                  onClick={() => setFilter(status)}
                >
                  {status}
                </button>
              ))}
            </div>
          </div>

          {error && <div className="alert alert-danger small">{error}</div>}

          <div className="row g-4">
            {/* Orders Queue Table */}
            <div className="col-12 col-xl-8">
              <div className="card sv-card p-3">
                {loading ? (
                  <p className="sv-muted mb-0">Loading orders...</p>
                ) : visibleOrders.length === 0 ? (
                  <p className="sv-muted mb-0">No orders in &ldquo;{filter}&rdquo; status.</p>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-hover align-middle small mb-0">
                      <thead>
                        <tr>
                          <th>Order ID</th>
                          <th>Time</th>
                          <th>Fulfilment</th>
                          <th>Items</th>
                          <th>Qty</th>
                          <th>Total</th>
                          <th>Status</th>
                          <th></th>
                        </tr>
                      </thead>
                      <tbody>
                        {visibleOrders.map((order) => (
                          <OrderRow
                            key={order.orderId}
                            order={order}
                            selected={selectedOrder?.orderId === order.orderId}
                            onView={(o) => {
                              setSelectedOrderId(o.orderId);
                              setShowCancelBox(false);
                              setCancelReason('');
                            }}
                          />
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            {/* Order Detail Inspector */}
            <div className="col-12 col-xl-4">
              {selectedOrder ? (
                <div className="card sv-card p-4">
                  <div className="d-flex justify-content-between align-items-start mb-2">
                    <div>
                      <small className="sv-muted">Order ID</small>
                      <h5 className="mb-0">#{selectedOrder.orderId}</h5>
                    </div>
                    <span
                      className={`sv-status ${
                        selectedOrder.status === 'Received' ? 'sv-status-green' : 'sv-status-red'
                      }`}
                    >
                      {selectedOrder.status}
                    </span>
                  </div>

                  <div className="small mb-3">
                    <div>
                      <span className="sv-muted">Customer:</span>{' '}
                      <strong>{selectedOrder.customerName}</strong> ({selectedOrder.phone})
                    </div>
                    <div>
                      <span className="sv-muted">Source / Fulfilment:</span>{' '}
                      <strong className="text-capitalize">
                        {selectedOrder.order_source} &bull; {selectedOrder.fulfilment}
                      </strong>
                    </div>
                    <div>
                      <span className="sv-muted">Payment:</span>{' '}
                      <strong
                        className={
                          selectedOrder.paymentStatus === 'Paid'
                            ? 'text-success'
                            : selectedOrder.paymentStatus === 'Cancelled'
                            ? 'text-danger'
                            : 'text-warning'
                        }
                      >
                        {selectedOrder.paymentStatus}
                      </strong>
                    </div>
                  </div>

                  {selectedOrder.status === 'Cancelled' && selectedOrder.cancelReason && (
                    <div className="alert alert-danger py-2 small mb-3">
                      <strong>Cancellation Reason:</strong> {selectedOrder.cancelReason}
                      {selectedOrder.cancelledByName && (
                        <div className="text-muted mt-1">
                          Cancelled by: {selectedOrder.cancelledByName}
                        </div>
                      )}
                    </div>
                  )}

                  <hr />
                  <h6 className="small fw-bold">Items (Snapshot at Order Time)</h6>
                  <ul className="list-unstyled small mb-3">
                    {selectedOrder.items.map((item, idx) => (
                      <li
                        key={idx}
                        className="d-flex justify-content-between py-1 border-bottom"
                      >
                        <span>
                          {item.name} &times; {item.quantity}
                        </span>
                        <strong>{formatPrice(item.price * item.quantity)}</strong>
                      </li>
                    ))}
                  </ul>

                  <div className="d-flex justify-content-between mb-3">
                    <span>Total</span>
                    <strong className="sv-accent fs-5">{formatPrice(selectedOrder.total)}</strong>
                  </div>

                  {selectedOrder.paymentStatus === 'Unpaid' && (
                    <button
                      type="button"
                      className="btn sv-btn btn-sm rounded-pill w-100 mb-2"
                      disabled={updating}
                      onClick={handleMarkPaid}
                    >
                      {updating ? 'Updating...' : 'Mark Paid'}
                    </button>
                  )}

                  {selectedOrder.status === 'Received' && !showCancelBox && (
                    <button
                      type="button"
                      className="btn sv-btn-outline btn-sm rounded-pill w-100"
                      onClick={() => setShowCancelBox(true)}
                    >
                      Cancel Order
                    </button>
                  )}

                  {showCancelBox && (
                    <form onSubmit={handleCancelOrder} className="mt-2">
                      <label className="form-label small fw-medium">
                        Cancellation Reason <span className="sv-accent">*</span>
                      </label>
                      <textarea
                        rows="2"
                        className="form-control form-control-sm mb-2"
                        placeholder="Required: enter reason..."
                        value={cancelReason}
                        onChange={(e) => setCancelReason(e.target.value)}
                        required
                      />
                      <div className="d-flex gap-2">
                        <button
                          type="submit"
                          className="btn sv-btn btn-sm rounded-pill flex-grow-1"
                          disabled={updating || !cancelReason.trim()}
                        >
                          {updating ? 'Cancelling...' : 'Confirm Cancel'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-light btn-sm rounded-pill"
                          onClick={() => setShowCancelBox(false)}
                        >
                          Close
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              ) : (
                <div className="card sv-card p-4 text-center sv-muted">
                  Select an order from the queue to inspect items or update status.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Orders;
