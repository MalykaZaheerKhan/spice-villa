// client/src/components/reservation/BookingSlip.jsx
import formatDate, { formatTime } from '../../utils/formatDate';
import formatPrice from '../../utils/formatPrice';

const STATUS_CLASS = {
  Confirmed: 'sv-status-green',
  Seated: 'sv-status-saffron',
  Cancelled: 'sv-status-red',
};

function BookingSlip({ booking, onCancel }) {
  if (!booking) return null;

  const bookingRef = booking.booking_ref || booking.bookingId;
  const qrToken = booking.qr_token || booking.qrToken || bookingRef;
  const guestName = booking.guest_name || booking.customerName;
  const guests = booking.guest_count || booking.guests;
  const area = booking.area_name || booking.area;
  const feePaid = booking.deposit_amount ?? booking.feePaid ?? 1000;
  const dateVal = booking.date || booking.start_time;
  const timeVal =
    booking.time ||
    (booking.start_time ? new Date(booking.start_time).toTimeString().slice(0, 5) : '');
  const duration =
    booking.duration ||
    (booking.start_time && booking.end_time
      ? Math.round(
          ((new Date(booking.end_time) - new Date(booking.start_time)) / 3600000) * 10
        ) / 10
      : 2);

  const qrDataUrl = booking.qr_code || null;

  const statusTone = STATUS_CLASS[booking.status] || 'sv-status-grey';

  return (
    <div className="card sv-card p-4 sv-slip">
      {/* Top row: booking reference and status */}
      <div className="d-flex justify-content-between align-items-start mb-3">
        <div>
          <small className="sv-muted">Booking ID</small>
          <h4 className="mb-0">{bookingRef}</h4>
        </div>
        <span className={`sv-status ${statusTone}`}>{booking.status}</span>
      </div>

      <div className="row g-3 align-items-center">
        {/* Booking details */}
        <div className="col-12 col-md-8">
          <table className="table table-sm mb-0 small">
            <tbody>
              <tr>
                <td className="sv-muted">Guest</td>
                <td className="fw-semibold text-end">{guestName}</td>
              </tr>
              <tr>
                <td className="sv-muted">Date</td>
                <td className="fw-semibold text-end">{formatDate(dateVal)}</td>
              </tr>
              <tr>
                <td className="sv-muted">Start time</td>
                <td className="fw-semibold text-end">{formatTime(timeVal)}</td>
              </tr>
              <tr>
                <td className="sv-muted">Duration</td>
                <td className="fw-semibold text-end">
                  {duration} {Number(duration) === 1 ? 'hour' : 'hours'}
                </td>
              </tr>
              <tr>
                <td className="sv-muted">Area &amp; guests</td>
                <td className="fw-semibold text-end text-capitalize">
                  {area}
                  {booking.table_code ? ` (${booking.table_code})` : ''} &bull; {guests} guests
                </td>
              </tr>
              <tr>
                <td className="sv-muted">Fee paid</td>
                <td className="fw-semibold text-end">
                  {formatPrice(feePaid)} (deducted from bill)
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* QR code */}
        <div className="col-12 col-md-4 text-center">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt="Booking QR code"
              className="img-fluid rounded border p-1 bg-white"
              width="150"
              height="150"
            />
          ) : (
            <div className="rounded border p-3 bg-white small text-break font-monospace">
              {qrToken}
            </div>
          )}
          <small className="d-block sv-muted mt-1">Show on arrival</small>
        </div>
      </div>

      {/* Arrival instructions */}
      <div className="alert alert-light border small mt-3 mb-0">
        Please arrive within <strong>30 minutes</strong> of your start time. After 30 minutes
        your QR expires and the table is released.
      </div>

      {/* Print and Cancel actions (hidden when printing) */}
      <div className="d-flex flex-wrap gap-2 mt-3 d-print-none">
        <button
          type="button"
          className="btn sv-btn-outline btn-sm rounded-pill px-3"
          onClick={() => window.print()}
        >
          Print Slip
        </button>
        {onCancel && booking.status === 'Confirmed' && (
          <button
            type="button"
            className="btn sv-btn btn-sm rounded-pill px-3"
            onClick={onCancel}
          >
            Cancel Booking
          </button>
        )}
      </div>
    </div>
  );
}

export default BookingSlip;