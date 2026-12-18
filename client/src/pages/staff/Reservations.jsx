// client/src/pages/staff/Reservations.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import {
  getReservations,
  checkInReservation,
  cancelReservation,
} from '../../api/reservations';
import { getTables, seatWalkInTable } from '../../api/tables';
import useAuth from '../../hooks/useAuth';
import formatDate, { formatTime } from '../../utils/formatDate';
import formatPrice from '../../utils/formatPrice';

function Reservations() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  // Reservations list + QR/Booking Ref check-in
  const [reservations, setReservations] = useState([]);
  const [codeQuery, setCodeQuery] = useState('');
  const [checkInMsg, setCheckInMsg] = useState({ type: '', text: '' });
  const [checkingIn, setCheckingIn] = useState(false);

  // Walk-in seating
  const [tables, setTables] = useState([]);
  const [walkIn, setWalkIn] = useState({ guests: '2', area: 'indoor' });
  const [walkInMsg, setWalkInMsg] = useState({ type: '', text: '' });
  const [seatingTableId, setSeatingTableId] = useState(null);

  const loadData = useCallback(async () => {
    try {
      const [resList, tableList] = await Promise.all([getReservations(), getTables()]);
      setReservations(Array.isArray(resList) ? resList : []);
      setTables(Array.isArray(tableList) ? tableList : []);
    } catch (err) {
      setCheckInMsg({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to load reception data.',
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([getReservations(), getTables()])
      .then(([resList, tableList]) => {
        if (cancelled) return;
        setReservations(Array.isArray(resList) ? resList : []);
        setTables(Array.isArray(tableList) ? tableList : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setCheckInMsg({
            type: 'danger',
            text: err.response?.data?.message || 'Failed to load reception data.',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCheckIn = async (code) => {
    const trimmed = String(code || '').trim();
    if (!trimmed) {
      setCheckInMsg({ type: 'danger', text: 'Enter a Booking Ref or QR token.' });
      return;
    }

    setCheckingIn(true);
    setCheckInMsg({ type: '', text: '' });
    try {
      const data = await checkInReservation({ code: trimmed });
      setCheckInMsg({
        type: 'success',
        text: `Guest checked in & seated! Dining session #${data.session?.session_id} opened.`,
      });
      setCodeQuery('');
      await loadData();
    } catch (err) {
      setCheckInMsg({
        type: 'danger',
        text: err.response?.data?.message || 'Valid confirmed reservation not found.',
      });
    } finally {
      setCheckingIn(false);
    }
  };

  const handleCancel = async (reservationId) => {
    setCheckInMsg({ type: '', text: '' });
    try {
      await cancelReservation(reservationId, 'Cancelled by receptionist');
      setCheckInMsg({ type: 'info', text: 'Reservation cancelled.' });
      await loadData();
    } catch (err) {
      setCheckInMsg({
        type: 'danger',
        text: err.response?.data?.message || 'Could not cancel reservation.',
      });
    }
  };

  const matchingWalkInTables = tables.filter(
    (t) =>
      t.status === 'Available' &&
      (walkIn.area === 'all' ||
        (t.area_name || '').toLowerCase() === walkIn.area.toLowerCase()) &&
      t.capacity >= Math.max(1, Number(walkIn.guests) || 1)
  );

  const handleSeatWalkIn = async (table) => {
    setSeatingTableId(table.table_id);
    setWalkInMsg({ type: '', text: '' });
    try {
      await seatWalkInTable(table.table_id, {
        guest_count: Math.max(1, Number(walkIn.guests) || 2),
      });
      setWalkInMsg({
        type: 'success',
        text: `Walk-in party of ${walkIn.guests} seated at ${table.table_code} (Occupied).`,
      });
      await loadData();
    } catch (err) {
      setWalkInMsg({
        type: 'danger',
        text: err.response?.data?.message || 'Unable to seat walk-in party.',
      });
    } finally {
      setSeatingTableId(null);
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
            Reception &amp; <span className="sv-accent">Check-in</span>
          </h2>
          <p className="small sv-muted mb-4">
            Check in guests by Booking Ref / QR token or seat walk-in parties at available tables.
          </p>

          <div className="row g-4 mb-4">
            {/* Section A: QR / Booking Ref Check-in */}
            <div className="col-12 col-lg-6">
              <div className="card sv-card p-4 h-100">
                <h5 className="mb-3">Guest Arrival Check-in</h5>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleCheckIn(codeQuery);
                  }}
                  className="input-group mb-3"
                >
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Booking Ref (e.g. SV-XXXXXX) or QR token"
                    value={codeQuery}
                    onChange={(e) => setCodeQuery(e.target.value)}
                    disabled={checkingIn}
                  />
                  <button
                    type="submit"
                    className="btn sv-btn"
                    disabled={checkingIn}
                  >
                    {checkingIn ? 'Checking in...' : 'Check In & Seat'}
                  </button>
                </form>

                {checkInMsg.text && (
                  <div className={`alert alert-${checkInMsg.type} small mb-0`}>
                    {checkInMsg.text}
                  </div>
                )}
              </div>
            </div>

            {/* Section B: Walk-in Seating */}
            <div className="col-12 col-lg-6">
              <div className="card sv-card p-4 h-100">
                <h5 className="mb-3">Walk-in Seating</h5>
                <div className="row g-2 mb-3">
                  <div className="col-6">
                    <label className="form-label small fw-medium" htmlFor="walkInGuests">
                      Party Size
                    </label>
                    <input
                      id="walkInGuests"
                      type="number"
                      min="1"
                      max="12"
                      className="form-control form-control-sm"
                      value={walkIn.guests}
                      onChange={(e) => setWalkIn({ ...walkIn, guests: e.target.value })}
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-medium" htmlFor="walkInArea">
                      Area
                    </label>
                    <select
                      id="walkInArea"
                      className="form-select form-select-sm"
                      value={walkIn.area}
                      onChange={(e) => setWalkIn({ ...walkIn, area: e.target.value })}
                    >
                      <option value="indoor">Indoor</option>
                      <option value="outdoor">Outdoor</option>
                      <option value="all">All Areas</option>
                    </select>
                  </div>
                </div>

                {walkInMsg.text && (
                  <div className={`alert alert-${walkInMsg.type} small py-2`}>
                    {walkInMsg.text}
                  </div>
                )}

                {matchingWalkInTables.length === 0 ? (
                  <p className="small sv-muted mb-0">
                    No available tables fit {walkIn.guests} guests in this area.
                  </p>
                ) : (
                  <div className="d-flex flex-wrap gap-2">
                    {matchingWalkInTables.map((t) => (
                      <button
                        key={t.table_id}
                        type="button"
                        className="btn btn-sm sv-btn-outline rounded-pill px-3"
                        disabled={seatingTableId === t.table_id}
                        onClick={() => handleSeatWalkIn(t)}
                      >
                        {seatingTableId === t.table_id
                          ? 'Seating...'
                          : `Seat ${t.table_code} (${t.capacity}p)`}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Reservations Table */}
          <div className="card sv-card p-3">
            <h5 className="mb-3">Recent Reservations</h5>
            {reservations.length === 0 ? (
              <p className="small sv-muted mb-0">No reservations found.</p>
            ) : (
              <div className="table-responsive">
                <table className="table table-hover align-middle small mb-0">
                  <thead>
                    <tr>
                      <th>Ref</th>
                      <th>Guest</th>
                      <th>Date &amp; Time</th>
                      <th>Area / Table</th>
                      <th>Guests</th>
                      <th>Deposit</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reservations.map((r) => (
                      <tr key={r.reservation_id}>
                        <td className="fw-semibold">{r.booking_ref}</td>
                        <td>
                          <div>{r.guest_name}</div>
                          <small className="sv-muted">{r.guest_phone}</small>
                        </td>
                        <td>
                          <div>{formatDate(r.start_time)}</div>
                          <small className="sv-muted">
                            {formatTime(new Date(r.start_time).toTimeString().slice(0, 5))}
                          </small>
                        </td>
                        <td className="text-capitalize">
                          {r.area_name || '—'} {r.table_code ? `(${r.table_code})` : ''}
                        </td>
                        <td>{r.guest_count}</td>
                        <td>{formatPrice(r.deposit_amount || 1000)}</td>
                        <td>
                          <span className="sv-status sv-status-saffron">{r.status}</span>
                        </td>
                        <td>
                          <div className="d-flex gap-2">
                            {['Confirmed', 'Arrived'].includes(r.status) && (
                              <button
                                type="button"
                                className="btn btn-sm sv-btn rounded-pill px-2"
                                disabled={checkingIn}
                                onClick={() => handleCheckIn(r.booking_ref)}
                              >
                                Check In
                              </button>
                            )}
                            {['Held', 'Confirmed'].includes(r.status) && (
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger rounded-pill px-2"
                                onClick={() => handleCancel(r.reservation_id)}
                              >
                                Cancel
                              </button>
                            )}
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

export default Reservations;
