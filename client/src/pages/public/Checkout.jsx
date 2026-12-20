// client/src/pages/public/Checkout.jsx
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { createOrder } from "../../api/orders";
import useCart from "../../hooks/useCart";
import formatPrice from "../../utils/formatPrice";
import { isValidPhone11, PHONE_ERROR_MSG } from "../../utils/validators";

function generateSubmissionToken() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

function Checkout() {
  const { items, totalPrice, clearCart } = useCart();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    type: "Pickup",
    paymentMethod: "Online",
  });
  const [fieldErrors, setFieldErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const submissionTokenRef = useRef(generateSubmissionToken());

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: "" }));
    }
  };

  const validate = () => {
    const errors = {};
    const trimmedName = form.name.trim();
    const trimmedPhone = form.phone.trim();

    if (!trimmedName) {
      errors.name = "Customer name is required.";
    } else if (trimmedName.length < 2) {
      errors.name = "Name must be at least 2 characters.";
    }

    if (!trimmedPhone) {
      errors.phone = "Phone number is required.";
    } else if (!isValidPhone11(trimmedPhone)) {
      errors.phone = PHONE_ERROR_MSG;
    }

    if (!["Pickup", "Delivery"].includes(form.type)) {
      errors.type = "Please select a valid fulfilment type.";
    }

    if (!["Online", "Cash"].includes(form.paymentMethod)) {
      errors.paymentMethod = "Please select a valid payment method.";
    }

    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || items.length === 0) return;

    const errors = validate();
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      setError("Please fix the highlighted fields before placing your order.");
      return;
    }

    if (items.some((i) => !Number.isInteger(Number(i.quantity)) || Number(i.quantity) < 1)) {
      setError("Each item must have a whole-number quantity of at least 1.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const trimmedName = form.name.trim();
      const trimmedPhone = form.phone.trim();

      const payload = {
        submission_token: submissionTokenRef.current,
        order_source: "Online",
        customer_name: trimmedName,
        customer_phone: trimmedPhone,
        fulfilment_type: form.type,
        payment_method: form.paymentMethod,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: Number(i.quantity),
          expected_price: Number(i.price) > 0 ? Number(i.price) : undefined,
        })),
      };

      const data = await createOrder(payload);
      clearCart();
      // Rotate token so a future intentional order creates a new order record
      submissionTokenRef.current = generateSubmissionToken();
      setConfirmedOrder({
        ...data,
        customer_name: trimmedName,
        customer_phone: trimmedPhone,
        fulfilment_type: form.type,
      });
    } catch (err) {
      const apiErrors = err.response?.data?.errors;
      if (Array.isArray(apiErrors) && apiErrors.length > 0) {
        const mapped = {};
        for (const item of apiErrors) {
          if (item.field === "customer_name") mapped.name = item.message;
          if (item.field === "customer_phone") mapped.phone = item.message;
          if (item.field === "fulfilment_type") mapped.type = item.message;
        }
        if (Object.keys(mapped).length > 0) setFieldErrors(mapped);
      }
      setError(
        err.response?.data?.message ||
          "Could not place the order. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  /* ========== ORDER CONFIRMATION ========== */
  if (confirmedOrder) {
    return (
      <section className="py-5">
        <div className="container" style={{ maxWidth: 640 }}>
          <div className="card sv-card p-4 p-md-5 text-center shadow-sm">
            <span className="badge sv-tag align-self-center mb-3 px-3 py-2">
              Order Received
            </span>
            <h1 className="display-6 mb-2">Thank you, {confirmedOrder.customer_name}!</h1>
            <p className="sv-muted mb-4">
              Your order has been placed and sent to our kitchen.
            </p>

            <div className="text-start border-top border-bottom py-3 mb-4">
              <div className="d-flex justify-content-between py-1">
                <span className="sv-muted">Order ID</span>
                <strong className="sv-accent">#{confirmedOrder.order_id}</strong>
              </div>
              <div className="d-flex justify-content-between py-1">
                <span className="sv-muted">Fulfilment</span>
                <span>{confirmedOrder.fulfilment_type}</span>
              </div>
              <div className="d-flex justify-content-between py-1">
                <span className="sv-muted">Payment Status</span>
                <span>{confirmedOrder.payment_status}</span>
              </div>

              {Array.isArray(confirmedOrder.items) && confirmedOrder.items.length > 0 && (
                <div className="mt-3 pt-2 border-top">
                  <div className="small fw-semibold mb-2">Items</div>
                  {confirmedOrder.items.map((line) => (
                    <div
                      key={line.item_id}
                      className="d-flex justify-content-between small py-1"
                    >
                      <span>
                        {line.item_name} &times; {line.quantity}
                      </span>
                      <span>{formatPrice(line.line_total)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="d-flex justify-content-between pt-3 mt-2 border-top fw-bold">
                <span>Total</span>
                <span className="sv-accent">
                  {formatPrice(confirmedOrder.total_amount)}
                </span>
              </div>
            </div>

            <div className="d-flex justify-content-center gap-3">
              <Link to="/menu" className="btn sv-btn rounded-pill px-4">
                Order More
              </Link>
              <Link to="/" className="btn sv-btn-outline rounded-pill px-4">
                Back to Home
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  /* ========== EMPTY CART ========== */
  if (items.length === 0) {
    return (
      <section className="py-5 text-center">
        <div className="container">
          <h1 className="display-6">Your cart is empty</h1>
          <p className="sv-muted">Add some dishes from the menu first.</p>
          <Link to="/menu" className="btn sv-btn px-4">
            Go to Menu
          </Link>
        </div>
      </section>
    );
  }

  /* ========== CHECKOUT FORM ========== */
  return (
    <section className="py-5">
      <div className="container">
        <h1 className="display-6 text-center">Checkout</h1>
        <div className="sv-divider mb-4"></div>

        <div className="row g-4">
          {/* Customer details */}
          <div className="col-12 col-lg-7">
            <form className="card sv-card p-4" onSubmit={handleSubmit} noValidate>
              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutName">
                  Name
                </label>
                <input
                  id="checkoutName"
                  className={`form-control ${fieldErrors.name ? "is-invalid" : ""}`}
                  name="name"
                  placeholder="Enter your full name"
                  value={form.name}
                  onChange={handleChange}
                  disabled={loading}
                  aria-invalid={Boolean(fieldErrors.name)}
                />
                {fieldErrors.name && (
                  <div className="invalid-feedback">{fieldErrors.name}</div>
                )}
              </div>

              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutPhone">
                  Phone (11 digits, numbers only)
                </label>
                <input
                  id="checkoutPhone"
                  type="tel"
                  inputMode="numeric"
                  className={`form-control ${fieldErrors.phone ? "is-invalid" : ""}`}
                  name="phone"
                  placeholder="e.g. 03001234567"
                  maxLength={11}
                  value={form.phone}
                  onChange={handleChange}
                  disabled={loading}
                  aria-invalid={Boolean(fieldErrors.phone)}
                />
                {fieldErrors.phone && (
                  <div className="invalid-feedback">{fieldErrors.phone}</div>
                )}
              </div>

              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutType">
                  Fulfilment Type
                </label>
                <select
                  id="checkoutType"
                  className={`form-select ${fieldErrors.type ? "is-invalid" : ""}`}
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  disabled={loading}
                >
                  <option value="Pickup">Pickup</option>
                  <option value="Delivery">Delivery</option>
                </select>
                {fieldErrors.type && (
                  <div className="invalid-feedback">{fieldErrors.type}</div>
                )}
              </div>

              <div className="mb-4">
                <label className="form-label" htmlFor="checkoutPayment">
                  Payment Method
                </label>
                <select
                  id="checkoutPayment"
                  className={`form-select ${fieldErrors.paymentMethod ? "is-invalid" : ""}`}
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleChange}
                  disabled={loading}
                >
                  <option value="Online">Online Payment</option>
                  <option value="Cash">Cash on Pickup / Delivery</option>
                </select>
                {fieldErrors.paymentMethod && (
                  <div className="invalid-feedback">{fieldErrors.paymentMethod}</div>
                )}
              </div>

              {error && (
                <div className="alert alert-danger py-2 small" role="alert">
                  {error}
                </div>
              )}

              <button
                className="btn sv-btn rounded-pill py-2"
                type="submit"
                disabled={loading}
              >
                {loading
                  ? "Placing order..."
                  : form.paymentMethod === "Online"
                  ? "Place Order & Pay"
                  : "Place Order"}
              </button>
            </form>
          </div>

          {/* Order summary */}
          <div className="col-12 col-lg-5">
            <div className="card sv-card p-4">
              <h5>Order Summary</h5>
              {items.map((i) => (
                <div
                  className="d-flex justify-content-between sv-cart-line py-2"
                  key={i.id}
                >
                  <span>
                    {i.name} &times; {i.quantity}
                  </span>
                  <span>
                    {i.price > 0
                      ? formatPrice(i.price * i.quantity)
                      : "[Rs. ---]"}
                  </span>
                </div>
              ))}
              <div className="d-flex justify-content-between pt-3 fw-bold">
                <span>Total</span>
                <span className="sv-accent">
                  {totalPrice > 0 ? formatPrice(totalPrice) : "[Rs. ---]"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default Checkout;
