// client/src/pages/staff/Dashboard.jsx
import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import KpiCard from '../../components/staff/KpiCard';
import { getOrders } from '../../api/orders';
import { getReservations } from '../../api/reservations';
import { getTables } from '../../api/tables';
import { getBills } from '../../api/billings';
import useAuth from '../../hooks/useAuth';
import usePolling from '../../hooks/usePolling';
import formatPrice from '../../utils/formatPrice';

function toLocalDateKey(value) {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-CA');
}

async function loadDashboardStats() {
  const [orders, reservations, tables, bills] = await Promise.all([
    getOrders(),
    getReservations(),
    getTables(),
    getBills(),
  ]);

  const todayStr = toLocalDateKey(new Date());

  const orderList = Array.isArray(orders) ? orders : [];
  const resList = Array.isArray(reservations) ? reservations : [];
  const tableList = Array.isArray(tables) ? tables : [];
  const billList = Array.isArray(bills) ? bills : [];

  const receivedOrders = orderList.filter(
    (o) => o.payment_status !== 'Cancelled'
  ).length;

  const todayReservations = resList.filter(
    (r) =>
      ['Confirmed', 'Arrived', 'Seated'].includes(r.status) &&
      toLocalDateKey(r.start_time) === todayStr
  ).length;

  const availableTables = tableList.filter((t) => t.status === 'Available').length;
  const pendingBills = billList.filter((b) => b.status === 'Open').length;

  const orderRevenue = orderList
    .filter(
      (o) =>
        o.payment_status === 'Paid' &&
        !o.session_id &&
        toLocalDateKey(o.created_at) === todayStr
    )
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  const billRevenue = billList
    .filter(
      (b) =>
        b.status === 'Paid' &&
        toLocalDateKey(b.closed_at || b.created_at) === todayStr
    )
    .reduce((sum, b) => sum + Number(b.subtotal || 0), 0);

  return {
    receivedOrders,
    todayReservations,
    availableTables,
    totalTables: tableList.length,
    pendingBills,
    todayRevenue: orderRevenue + billRevenue,
  };
}

function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  const [stats, setStats] = useState({
    receivedOrders: 0,
    todayReservations: 0,
    availableTables: 0,
    totalTables: 0,
    pendingBills: 0,
    todayRevenue: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchSummary = useCallback(async () => {
    try {
      const data = await loadDashboardStats();
      setStats(data);
      setError('');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadDashboardStats()
      .then((data) => {
        if (!cancelled) {
          setStats(data);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load dashboard metrics.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  usePolling(fetchSummary, 10000);

  const handleLogout = () => {
    if (typeof logout === 'function') logout();
    navigate('/login');
  };

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <div className="col-12 col-md-3 col-lg-2 p-0">
          <StaffSidebar role={role} onLogout={handleLogout} />
        </div>

        <main className="col-12 col-md-9 col-lg-10 p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
            <div>
              <h2 className="mb-1">
                Staff <span className="sv-accent">Dashboard</span>
              </h2>
              <p className="small sv-muted mb-0">
                Live overview of orders, reservations, tables, and billing.
              </p>
            </div>
            <div className="d-flex gap-2">
              <Link to="/staff/orders" className="btn sv-btn btn-sm rounded-pill px-3">
                Orders Queue
              </Link>
              <Link to="/staff/reservations" className="btn sv-btn-outline btn-sm rounded-pill px-3">
                Reception &amp; Walk-in
              </Link>
            </div>
          </div>

          {error && <div className="alert alert-warning small">{error}</div>}

          {/* KPI Cards */}
          <div className="row g-3 mb-4">
            <div className="col-12 col-sm-6 col-xl-3">
              <KpiCard
                label="Active Orders"
                value={loading ? '...' : stats.receivedOrders}
                note="Non-cancelled orders in queue"
              />
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <KpiCard
                label="Today's Reservations"
                value={loading ? '...' : stats.todayReservations}
                note="Confirmed, Arrived & Seated"
              />
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <KpiCard
                label="Available Tables"
                value={loading ? '...' : `${stats.availableTables} / ${stats.totalTables}`}
                note="Ready for immediate seating"
              />
            </div>
            <div className="col-12 col-sm-6 col-xl-3">
              <KpiCard
                label="Open Bills"
                value={loading ? '...' : stats.pendingBills}
                note={loading ? 'Calculating revenue...' : `Today's revenue: ${formatPrice(stats.todayRevenue)}`}
              />
            </div>
          </div>

          {/* Quick Workflow Links */}
          <div className="row g-3">
            <div className="col-12 col-md-4">
              <div className="card sv-card p-4 h-100">
                <h5>1. Kitchen Orders</h5>
                <p className="small sv-muted">
                  Review incoming online and dine-in orders with snapshotted prices.
                </p>
                <Link to="/staff/orders" className="btn sv-btn-outline btn-sm rounded-pill mt-auto">
                  Open Orders Queue
                </Link>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="card sv-card p-4 h-100">
                <h5>2. Floor &amp; Walk-ins</h5>
                <p className="small sv-muted">
                  Inspect live table states, seat walk-in parties, or block/unblock tables.
                </p>
                <Link to="/staff/tables" className="btn sv-btn-outline btn-sm rounded-pill mt-auto">
                  Open Floor Tables
                </Link>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <div className="card sv-card p-4 h-100">
                <h5>3. Cashier &amp; Billing</h5>
                <p className="small sv-muted">
                  Generate bills, deduct Rs. 1,000 deposits, and release tables to 15-min cleaning.
                </p>
                <Link to="/staff/billing" className="btn sv-btn-outline btn-sm rounded-pill mt-auto">
                  Open Billing
                </Link>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Dashboard;
