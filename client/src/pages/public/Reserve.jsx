// client/src/pages/public/Reserve.jsx
import { useState, useRef } from "react";
import AvailabilityForm from "../../components/reservation/AvailabilityForm";
import BookingSlip from "../../components/reservation/BookingSlip";
import {
  checkTableAvailability,
  createReservation,
  getReservationByRef,
  cancelReservation,
} from "../../api/reservations";
import { isValidPhone11, isValidEmail, PHONE_ERROR_MSG } from "../../utils/validators";

function generateSubmissionToken() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function Reserve() {
  const [slot, setSlot] = useState(null);
  const [guestForm, setGuestForm] = useState({
    guest_name: "",
    guest_phone: "",
    guest_email: "",
  });
  const [guestErrors, setGuestErrors] = useState({});
  const [booking, setBooking] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [checking, setChecking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  // Find My Booking state (PDF 3.1.B)
  const [lookupForm, setLookupForm] = useState({ ref: "", phone: "" });
  const [lookupErrors, setLookupErrors] = useState({});
  const [lookingUp, setLookingUp] = useState(false);

  const submissionTokenRef = useRef(generateSubmissionToken());

  /* ========== 1. CHECK AVAILABILITY ========== */
  const handleCheckAvailability = async (values) => {
    setChecking(true);
    setError("");
    setMessage("");
    setSlot(null);
    setGuestErrors({});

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

      submissionTokenRef.current = generateSubmissionToken();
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

    const trimmedName = guestForm.guest_name.trim();
    const trimmedPhone = guestForm.guest_phone.trim();
    const trimmedEmail = guestForm.guest_email.trim();
    const foundErrors = {};

    if (!trimmedName) {
      foundErrors.guest_name = "Full name is required.";
    } else if (trimmedName.length < 2) {
      foundErrors.guest_name = "Full name must be at least 2 characters.";
    }

    if (!trimmedPhone) {
      foundErrors.guest_phone = "Phone number is required.";
    } else if (!isValidPhone11(trimmedPhone)) {
      foundErrors.guest_phone = PHONE_ERROR_MSG;
    }

    if (trimmedEmail && !isValidEmail(trimmedEmail)) {
      foundErrors.guest_email = "Please enter a valid email address.";
    }

    setGuestErrors(foundErrors);
    if (Object.keys(foundErrors).length > 0) {
      setError("Please fix the highlighted fields before confirming.");
      return;
    }

    setConfirming(true);
    setError("");
    setMessage("");
    try {
      const data = await createReservation({
        submission_token: submissionTokenRef.current,
        guest_name: trimmedName,
        guest_phone: trimmedPhone,
        guest_email: trimmedEmail || undefined,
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
      setGuestErrors({});
      submissionTokenRef.current = generateSubmissionToken();
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not confirm reservation. Please try another time."
      );
    } finally {
      setConfirming(false);
    }
  };

  /* ========== 3. FIND MY BOOKING ========== */
  const handleLookupBooking = async (e) => {
    e.preventDefault();
    if (lookingUp) return;

    const trimmedRef = lookupForm.ref.trim();
    const trimmedPhone = lookupForm.phone.trim();
    const errs = {};
    if (!trimmedRef) errs.ref = "Booking ID is required (e.g. SV-XXXXXX).";
    if (!trimmedPhone) {
      errs.phone = "Phone number is required.";
    } else if (!isValidPhone11(trimmedPhone)) {
      errs.phone = PHONE_ERROR_MSG;
    }
    setLookupErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setLookingUp(true);
    setError("");
    setMessage("");
    try {
      const data = await getReservationByRef(trimmedRef, trimmedPhone);
      setBooking(data);
      setSlot(null);
    } catch (err) {
      setError(err.response?.data?.message || "Booking not found.");
    } finally {
      setLookingUp(false);
    }
  };

  /* ========== 4. CANCEL RESERVATION ========== */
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
      setMessage(data.message || "Your reservation has been cancelled.");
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
                  noValidate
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
                        className={`form-control ${guestErrors.guest_name ? "is-invalid" : ""}`}
                        placeholder="e.g. Ayesha Khan"
                        value={guestForm.guest_name}
                        onChange={(e) => {
                          setGuestForm({ ...guestForm, guest_name: e.target.value });
                          if (guestErrors.guest_name) {
                            setGuestErrors({ ...guestErrors, guest_name: "" });
                          }
                        }}
                        disabled={confirming}
                      />
                      {guestErrors.guest_name && (
                        <div className="invalid-feedback">{guestErrors.guest_name}</div>
                      )}
                    </div>
                    <div className="col-12 col-sm-6">
                      <label className="form-label small fw-medium" htmlFor="resPhone">
                        Phone Number (11 digits, numbers only)
                      </label>
                      <input
                        id="resPhone"
                        type="tel"
                        inputMode="numeric"
                        maxLength={11}
                        className={`form-control ${guestErrors.guest_phone ? "is-invalid" : ""}`}
                        placeholder="e.g. 03001234567"
                        value={guestForm.guest_phone}
                        onChange={(e) => {
                          setGuestForm({ ...guestForm, guest_phone: e.target.value });
                          if (guestErrors.guest_phone) {
                            setGuestErrors({ ...guestErrors, guest_phone: "" });
                          }
                        }}
                        disabled={confirming}
                      />
                      {guestErrors.guest_phone && (
                        <div className="invalid-feedback">{guestErrors.guest_phone}</div>
                      )}
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-medium" htmlFor="resEmail">
                        Email <span className="sv-muted">(optional)</span>
                      </label>
                      <input
                        id="resEmail"
                        type="email"
                        className={`form-control ${guestErrors.guest_email ? "is-invalid" : ""}`}
                        placeholder="ayesha@example.com"
                        value={guestForm.guest_email}
                        onChange={(e) => {
                          setGuestForm({ ...guestForm, guest_email: e.target.value });
                          if (guestErrors.guest_email) {
                            setGuestErrors({ ...guestErrors, guest_email: "" });
                          }
                        }}
                        disabled={confirming}
                      />
                      {guestErrors.guest_email && (
                        <div className="invalid-feedback">{guestErrors.guest_email}</div>
                      )}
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

              {/* Find My Booking (PDF 3.1.B) */}
              <form
                className="sv-form-card p-4 shadow-sm mt-5"
                onSubmit={handleLookupBooking}
                noValidate
              >
                <h5 className="mb-1">Find My Booking</h5>
                <p className="small sv-muted mb-3">
                  Enter your booking ID and the 11-digit phone number used when booking.
                </p>
                <div className="row g-3 align-items-start">
                  <div className="col-12 col-sm-5">
                    <input
                      id="lookupRef"
                      type="text"
                      className={`form-control form-control-sm ${lookupErrors.ref ? "is-invalid" : ""}`}
                      placeholder="Booking ID (e.g. SV-XXXXXX)"
                      value={lookupForm.ref}
                      onChange={(e) => {
                        setLookupForm({ ...lookupForm, ref: e.target.value });
                        if (lookupErrors.ref) setLookupErrors({ ...lookupErrors, ref: "" });
                      }}
                      disabled={lookingUp}
                    />
                    {lookupErrors.ref && (
                      <div className="invalid-feedback">{lookupErrors.ref}</div>
                    )}
                  </div>
                  <div className="col-12 col-sm-5">
                    <input
                      id="lookupPhone"
                      type="tel"
                      inputMode="numeric"
                      maxLength={11}
                      className={`form-control form-control-sm ${lookupErrors.phone ? "is-invalid" : ""}`}
                      placeholder="11-digit phone number"
                      value={lookupForm.phone}
                      onChange={(e) => {
                        setLookupForm({ ...lookupForm, phone: e.target.value });
                        if (lookupErrors.phone) setLookupErrors({ ...lookupErrors, phone: "" });
                      }}
                      disabled={lookingUp}
                    />
                    {lookupErrors.phone && (
                      <div className="invalid-feedback">{lookupErrors.phone}</div>
                    )}
                  </div>
                  <div className="col-12 col-sm-2 d-grid">
                    <button
                      type="submit"
                      className="btn sv-btn-outline btn-sm rounded-pill"
                      disabled={lookingUp}
                    >
                      {lookingUp ? "Finding..." : "Find"}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </section>
    </>
  );
}

export default Reserve;
