// client/src/pages/staff/Billing.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import { getBills, generateBill, payBill } from '../../api/billings';
import { getTables } from '../../api/tables';
import useAuth from '../../hooks/useAuth';
import usePolling from '../../hooks/usePolling';
import formatPrice from '../../utils/formatPrice';

function normalizeBill(b) {
  return {
    ...b,
    billId: b.bill_id,
    tableName: b.table_code || `Table #${b.table_id}`,
    bookingId: b.booking_ref || null,
    subtotal: Number(b.subtotal || 0),
    reservationFeePaid: Number(b.deposit_deducted || 0),
    amountDue: Number(b.amount_due || 0),
  };
}

function Billing() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  const [bills, setBills] = useState([]);
  const [openSessions, setOpenSessions] = useState([]);
  const [selectedBillId, setSelectedBillId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(false);
  const [generatingId, setGeneratingId] = useState(null);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchBillingData = useCallback(async () => {
    try {
      const [billsData, tablesData] = await Promise.all([getBills(), getTables()]);
      const normalizedBills = (Array.isArray(billsData) ? billsData : []).map(normalizeBill);
      setBills(normalizedBills);

      const sessions = (Array.isArray(tablesData) ? tablesData : []).filter(
        (t) => t.session_id
      );
      setOpenSessions(sessions);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to load billing data.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getBills(), getTables()])
      .then(([billsData, tablesData]) => {
        if (cancelled) return;
        setBills((Array.isArray(billsData) ? billsData : []).map(normalizeBill));
        setOpenSessions(
          (Array.isArray(tablesData) ? tablesData : []).filter((t) => t.session_id)
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setMessage({
            type: 'danger',
            text: err.response?.data?.message || 'Failed to load billing data.',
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

  usePolling(fetchBillingData, 10000);

  const selectedBill = bills.find((b) => b.billId === selectedBillId) || null;

  const handleGenerateBill = async (session) => {
    setGeneratingId(session.session_id);
    setMessage({ type: '', text: '' });
    try {
      const created = await generateBill({ session_id: session.session_id });
      await fetchBillingData();
      setSelectedBillId(created.bill_id);
      setMessage({
        type: 'success',
        text: `Bill #${created.bill_id} generated for ${session.table_code}.`,
      });
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to generate bill.',
      });
    } finally {
      setGeneratingId(null);
    }
  };

  const handleSettleBill = async (e) => {
    e.preventDefault();
    if (!selectedBill || paying) return;

    setPaying(true);
    setMessage({ type: '', text: '' });

    try {
      await payBill(selectedBill.billId, { method: paymentMethod });
      setMessage({
        type: 'success',
        text: `Bill #${selectedBill.billId} marked Paid (${formatPrice(selectedBill.amountDue)} via ${paymentMethod}). Table ${selectedBill.tableName} is now set to Cleaning for 15 minutes.`,
      });
      setSelectedBillId(null);
      await fetchBillingData();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Payment recording failed.',
      });
    } finally {
      setPaying(false);
    }
  };

  const openBills = bills.filter((b) => b.status === 'Open');
  const paidBills = bills.filter((b) => b.status === 'Paid').slice(0, 5);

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
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-4">
            <div>
              <h2 className="mb-1">
                Table <span className="sv-accent">Billing</span>
              </h2>
              <p className="small sv-muted mb-0">
                Generate and settle table bills. Reservation fees (Rs. 1,000) are deducted
                automatically, and paid tables enter a 15-minute cleaning buffer.
              </p>
            </div>
            <button
              type="button"
              className="btn sv-btn-outline btn-sm rounded-pill px-3 mt-2 mt-md-0"
              onClick={fetchBillingData}
              disabled={loading}
            >
              Refresh
            </button>
          </div>

          {message.text && (
            <div className={`alert alert-${message.type} small`}>{message.text}</div>
          )}

          {/* Active Dining Sessions (Generate / Refresh Bill) */}
          {openSessions.length > 0 && (
            <div className="card sv-card p-3 mb-4">
              <h6 className="mb-2">Active Seated Tables</h6>
              <div className="d-flex flex-wrap gap-2">
                {openSessions.map((s) => (
                  <button
                    key={s.session_id}
                    type="button"
                    className="btn btn-sm sv-btn-outline rounded-pill px-3"
                    disabled={generatingId === s.session_id}
                    onClick={() => handleGenerateBill(s)}
                  >
                    {generatingId === s.session_id
                      ? 'Generating...'
                      : `Generate / Refresh Bill: ${s.table_code} (${s.session_type})`}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="row g-4">
            {/* Open Table Bills List */}
            <div className="col-12 col-lg-5">
              <div className="card sv-card p-3 mb-3">
                <h5 className="mb-3">Open Table Bills</h5>
                {loading ? (
                  <p className="small sv-muted mb-0">Loading bills...</p>
                ) : openBills.length === 0 ? (
                  <p className="small sv-muted mb-0">No open table bills right now.</p>
                ) : (
                  <div className="d-flex flex-column gap-2">
                    {openBills.map((bill) => (
                      <button
                        key={bill.billId}
                        type="button"
                        onClick={() => {
                          setSelectedBillId(bill.billId);
                          setMessage({ type: '', text: '' });
                        }}
                        className={`btn text-start p-3 border ${
                          selectedBill?.billId === bill.billId ? 'sv-nav-solid border-danger' : ''
                        }`}
                      >
                        <div className="d-flex justify-content-between align-items-center">
                          <strong>{bill.tableName}</strong>
                          <span className="sv-status sv-status-saffron">{bill.status}</span>
                        </div>
                        <div className="small sv-muted">
                          Bill #{bill.billId}{' '}
                          {bill.bookingId ? `• Booking ${bill.bookingId}` : '• Walk-in'}
                        </div>
                        <div className="fw-semibold sv-accent mt-1">
                          Due: {formatPrice(bill.amountDue)} (Subtotal: {formatPrice(bill.subtotal)})
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {paidBills.length > 0 && (
                <div className="card sv-card p-3">
                  <h6 className="mb-2">Recently Paid</h6>
                  <div className="d-flex flex-column gap-1 small">
                    {paidBills.map((b) => (
                      <button
                        key={b.billId}
                        type="button"
                        onClick={() => {
                          setSelectedBillId(b.billId);
                          setMessage({ type: '', text: '' });
                        }}
                        className={`btn btn-sm text-start d-flex justify-content-between border-0 border-bottom py-2 px-2 rounded-0 ${
                          selectedBill?.billId === b.billId ? 'sv-nav-solid' : ''
                        }`}
                      >
                        <span>
                          {b.tableName} &bull; Bill #{b.billId}
                        </span>
                        <strong className="text-success">{formatPrice(b.amountDue)}</strong>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Bill Receipt & Payment Form */}
            <div className="col-12 col-lg-7">
              {selectedBill ? (
                <div className="card sv-card p-4">
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <div>
                      <h4 className="mb-0">
                        {selectedBill.tableName} &mdash; Bill #{selectedBill.billId}
                      </h4>
                      <small className="sv-muted">
                        {selectedBill.bookingId
                          ? `Linked Reservation: ${selectedBill.bookingId}`
                          : 'Walk-in Dining Session'}
                      </small>
                    </div>
                    <span
                      className={`sv-status ${
                        selectedBill.status === 'Paid' ? 'sv-status-green' : 'sv-status-saffron'
                      }`}
                    >
                      {selectedBill.status}
                    </span>
                  </div>

                  {/* Totals & Automatic Reservation Fee Deduction */}
                  <div className="border-top pt-3 mb-4">
                    <div className="d-flex justify-content-between small mb-1">
                      <span className="sv-muted">Food Subtotal</span>
                      <strong>{formatPrice(selectedBill.subtotal)}</strong>
                    </div>

                    {selectedBill.reservationFeePaid > 0 && (
                      <div className="d-flex justify-content-between small text-success mb-1">
                        <span>Reservation Fee Already Paid (Deducted)</span>
                        <strong>&minus; {formatPrice(selectedBill.reservationFeePaid)}</strong>
                      </div>
                    )}

                    <div className="d-flex justify-content-between align-items-center mt-2 pt-2 border-top">
                      <span className="fw-bold">Net Amount Due</span>
                      <strong className="sv-accent fs-4">
                        {formatPrice(selectedBill.amountDue)}
                      </strong>
                    </div>
                  </div>

                  {selectedBill.status === 'Open' ? (
                    <form onSubmit={handleSettleBill}>
                      <div className="mb-3">
                        <label className="form-label small fw-medium" htmlFor="billPayMethod">
                          Payment Method
                        </label>
                        <select
                          id="billPayMethod"
                          className="form-select"
                          value={paymentMethod}
                          onChange={(e) => setPaymentMethod(e.target.value)}
                          disabled={paying}
                        >
                          <option value="Cash">Cash</option>
                          <option value="Card">Card / POS</option>
                          <option value="Online">Online Transfer</option>
                        </select>
                      </div>

                      <button
                        type="submit"
                        className="btn sv-btn w-100 rounded-pill py-2"
                        disabled={paying}
                      >
                        {paying
                          ? 'Recording Payment...'
                          : `Record Payment (${formatPrice(selectedBill.amountDue)}) & Release Table`}
                      </button>
                    </form>
                  ) : (
                    <div className="alert alert-success small mb-0">
                      This bill has already been settled.
                    </div>
                  )}
                </div>
              ) : (
                <div className="card sv-card p-5 text-center sv-muted">
                  Select an open table bill on the left (or generate one from an active seated
                  table) to review totals and record payment.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Billing;
