// client/src/pages/public/Checkout.jsx
import { useState, useRef } from "react";
import { Link } from "react-router-dom";
import { createOrder } from "../../api/orders";
import useCart from "../../hooks/useCart";
import formatPrice from "../../utils/formatPrice";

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
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [confirmedOrder, setConfirmedOrder] = useState(null);

  const submissionTokenRef = useRef(generateSubmissionToken());

  const handleChange = (e) =>
    setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading || items.length === 0) return;

    if (!form.name.trim() || !form.phone.trim()) {
      setError("Please enter your name and phone number.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const payload = {
        submission_token: submissionTokenRef.current,
        order_source: "Online",
        customer_name: form.name.trim(),
        customer_phone: form.phone.trim(),
        fulfilment_type: form.type,
        payment_method: form.paymentMethod,
        items: items.map((i) => ({
          id: i.id,
          name: i.name,
          quantity: i.quantity,
        })),
      };

      const data = await createOrder(payload);
      clearCart();
      setConfirmedOrder({
        ...data,
        customer_name: form.name.trim(),
        customer_phone: form.phone.trim(),
        fulfilment_type: form.type,
      });
    } catch (err) {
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
            <form className="card sv-card p-4" onSubmit={handleSubmit}>
              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutName">
                  Name
                </label>
                <input
                  id="checkoutName"
                  className="form-control"
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutPhone">
                  Phone
                </label>
                <input
                  id="checkoutPhone"
                  className="form-control"
                  name="phone"
                  value={form.phone}
                  onChange={handleChange}
                  disabled={loading}
                  required
                />
              </div>

              <div className="mb-3">
                <label className="form-label" htmlFor="checkoutType">
                  Fulfilment Type
                </label>
                <select
                  id="checkoutType"
                  className="form-select"
                  name="type"
                  value={form.type}
                  onChange={handleChange}
                  disabled={loading}
                >
                  <option value="Pickup">Pickup</option>
                  <option value="Delivery">Delivery</option>
                </select>
              </div>

              <div className="mb-4">
                <label className="form-label" htmlFor="checkoutPayment">
                  Payment Method
                </label>
                <select
                  id="checkoutPayment"
                  className="form-select"
                  name="paymentMethod"
                  value={form.paymentMethod}
                  onChange={handleChange}
                  disabled={loading}
                >
                  <option value="Online">Online Payment</option>
                  <option value="Cash">Cash on Pickup / Delivery</option>
                </select>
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
