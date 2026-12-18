// client/src/pages/public/Reserve.jsx
import { useState } from "react";
import AvailabilityForm from "../../components/reservation/AvailabilityForm";
import BookingSlip from "../../components/reservation/BookingSlip";
import {
  checkTableAvailability,
  createReservation,
  cancelReservation,
} from "../../api/reservations";

function Reserve() {
  const [slot, setSlot] = useState(null); // checked availability slot + matching tables
  const [guestForm, setGuestForm] = useState({
    guest_name: "",
    guest_phone: "",
    guest_email: "",
  });
  const [booking, setBooking] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  /* ========== 1. CHECK AVAILABILITY ========== */
  const handleCheckAvailability = async (values) => {
    setChecking(true);
    setError("");
    setMessage("");
    setSlot(null);

    try {
      const data = await checkTableAvailability({
        area: values.area,
        date: values.date,
        start_time: values.time,
        duration_hours: Number(values.duration),
        guest_count: Number(values.guests),
      });

      if (!data?.available || !Array.isArray(data.tables) || data.tables.length === 0) {
        setError(
          "No tables are available in that area for the selected date, time, and party size. Please try another slot."
        );
        return;
      }

      setSlot({
        ...values,
        tables: data.tables,
        start_time: data.start_time,
        end_time: data.end_time,
      });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not check availability. Please verify your date and time."
      );
    } finally {
      setChecking(false);
    }
  };

  /* ========== 2. CONFIRM RESERVATION ========== */
  const handleConfirmBooking = async (e) => {
    e.preventDefault();
    if (!slot || confirming) return;

    if (!guestForm.guest_name.trim() || !guestForm.guest_phone.trim()) {
      setError("Please enter your full name and phone number.");
      return;
    }

    setConfirming(true);
    setError("");
    setMessage("");
    try {
      const data = await createReservation({
        guest_name: guestForm.guest_name.trim(),
        guest_phone: guestForm.guest_phone.trim(),
        guest_email: guestForm.guest_email.trim() || undefined,
        area: slot.area,
        date: slot.date,
        start_time: slot.time,
        duration_hours: Number(slot.duration),
        guest_count: Number(slot.guests),
      });

      setBooking({
        ...data,
        date: slot.date,
        time: slot.time,
        duration: slot.duration,
      });
      setSlot(null);
      setGuestForm({ guest_name: "", guest_phone: "", guest_email: "" });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not confirm reservation. Please try another time."
      );
    } finally {
      setConfirming(false);
    }
  };

  /* ========== 3. CANCEL RESERVATION ========== */
  const handleCancel = async () => {
    if (!booking?.reservation_id) return;
    setError("");
    try {
      const data = await cancelReservation(
        booking.reservation_id,
        "Cancelled by guest",
        {
          booking_ref: booking.booking_ref,
          guest_phone: booking.guest_phone,
        }
      );
      setBooking((prev) => ({ ...prev, status: data.status || "Cancelled" }));
      setMessage("Your reservation has been cancelled.");
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not cancel this booking."
      );
    }
  };

  return (
    <>
      {/* Heading + rules */}
      <section className="sv-hero py-5 text-center">
        <div className="container">
          <h1 className="display-5 fw-bold">Reserve a Table</h1>
          <div className="sv-divider"></div>
          <p className="sv-muted mb-0">
            Rs. 1,000 is paid online and deducted from your food bill. Book at least 30
            minutes before, for up to 3 hours. Please arrive within 30 minutes of your
            start time, or the table is released.
          </p>
        </div>
      </section>

      {/* Booking flow */}
      <section className="py-5">
        <div className="container" style={{ maxWidth: 800 }}>
          {error && (
            <div className="alert alert-danger small" role="alert">
              {error}
            </div>
          )}
          {message && (
            <div className="alert alert-info small" role="alert">
              {message}
            </div>
          )}

          {booking ? (
            <div>
              <BookingSlip booking={booking} onCancel={handleCancel} />
              <div className="text-center mt-4">
                <button
                  type="button"
                  className="btn sv-btn rounded-pill px-4"
                  onClick={() => {
                    setBooking(null);
                    setSlot(null);
                    setMessage("");
                    setError("");
                  }}
                >
                  Make Another Booking
                </button>
              </div>
            </div>
          ) : (
            <>
              <AvailabilityForm
                onSubmit={handleCheckAvailability}
                initialValues={slot || {}}
                loading={checking}
              />

              {slot && (
                <form
                  className="sv-form-card p-4 shadow mt-4"
                  onSubmit={handleConfirmBooking}
                >
                  <div className="d-flex justify-content-between align-items-center mb-3">
                    <h4 className="mb-0">
                      Table Available in{" "}
                      <span className="sv-accent text-capitalize">{slot.area}</span>
                    </h4>
                    <span className="badge sv-tag">
                      {slot.tables.length}{" "}
                      {slot.tables.length === 1 ? "table" : "tables"} open
                    </span>
                  </div>
                  <p className="small sv-muted mb-3">
                    {slot.date} at {slot.time} for {slot.duration} hrs ({slot.guests}{" "}
                    guests) &bull; Deposit: Rs. 1,000
                  </p>

                  <div className="row g-3">
                    <div className="col-12 col-sm-6">
                      <label className="form-label small fw-medium" htmlFor="resName">
                        Full Name
                      </label>
                      <input
                        id="resName"
                        type="text"
                        className="form-control"
                        placeholder="e.g. Ayesha Khan"
                        value={guestForm.guest_name}
                        onChange={(e) =>
                          setGuestForm({ ...guestForm, guest_name: e.target.value })
                        }
                        disabled={confirming}
                        required
                      />
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="form-label small fw-medium" htmlFor="resPhone">
                        Phone Number
                      </label>
                      <input
                        id="resPhone"
                        type="tel"
                        className="form-control"
                        placeholder="0300-1234567"
                        value={guestForm.guest_phone}
                        onChange={(e) =>
                          setGuestForm({ ...guestForm, guest_phone: e.target.value })
                        }
                        disabled={confirming}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-medium" htmlFor="resEmail">
                        Email <span className="sv-muted">(optional)</span>
                      </label>
                      <input
                        id="resEmail"
                        type="email"
                        className="form-control"
                        placeholder="ayesha@example.com"
                        value={guestForm.guest_email}
                        onChange={(e) =>
                          setGuestForm({ ...guestForm, guest_email: e.target.value })
                        }
                        disabled={confirming}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="btn sv-btn w-100 rounded-pill py-2 mt-4"
                    disabled={confirming}
                  >
                    {confirming
                      ? "Confirming reservation..."
                      : "Confirm & Pay Rs. 1,000 Deposit"}
                  </button>
                </form>
              )}
            </>
          )}
        </div>
      </section>
    </>
  );
}

export default Reserve;
