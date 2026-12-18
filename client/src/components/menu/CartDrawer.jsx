// CartDrawer.jsx - the cart panel that slides in from the right.
// It only SHOWS data. The Menu page (with CartContext) owns the cart and passes it in.
// Props:
//   show       : true = drawer is open
//   items      : [{ id, name, price, quantity }]
//   onClose    : close the drawer
//   onIncrease : (id) => add one
//   onDecrease : (id) => remove one (parent removes the item when quantity reaches 0)
//   onRemove   : (id) => delete the whole line
//   onCheckout : go to the Checkout page
import formatPrice from '../../utils/formatPrice';

function CartDrawer({ show, items, onClose, onIncrease, onDecrease, onRemove, onCheckout }) {
  if (!show) return null;   // closed -> draw nothing

  // total = sum of (price x quantity)
  const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const count = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <>
      {/* ---------- 1. Dark background (click to close) ---------- */}
      <div className="sv-backdrop position-fixed top-0 start-0 w-100 h-100" onClick={onClose}></div>

      {/* ---------- 2. Drawer ---------- */}
      <aside className="sv-drawer position-fixed top-0 end-0 h-100 d-flex flex-column p-4">
        {/* header */}
        <div className="d-flex justify-content-between align-items-center mb-1">
          <h4 className="mb-0">Your <span className="sv-accent">Order</span></h4>
          <button type="button" className="btn-close" onClick={onClose}></button>
        </div>
        <small className="sv-muted">{count} {count === 1 ? 'item' : 'items'}</small>

        {/* items */}
        <div className="flex-grow-1 overflow-auto mt-2">
          {items.length === 0 && <p className="sv-muted mt-4">Your cart is empty.</p>}

          {items.map((item) => (
            <div key={item.id} className="sv-cart-line d-flex justify-content-between align-items-center py-3">
              <div>
                <div>{item.name}</div>
                <small className="sv-accent">{formatPrice(item.price)}</small>
              </div>
              <div className="d-flex align-items-center gap-3">
                <div className="sv-stepper">
                  <button type="button" onClick={() => onDecrease(item.id)}>&minus;</button>
                  <span>{item.quantity}</span>
                  <button type="button" onClick={() => onIncrease(item.id)}>+</button>
                </div>
                <button type="button" className="btn btn-link btn-sm sv-muted p-0" onClick={() => onRemove(item.id)}>
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* ---------- 3. Total + buttons ---------- */}
        <div className="pt-3">
          <div className="d-flex justify-content-between py-2">
            <span>Total</span>
            <strong className="sv-accent fs-5">{formatPrice(total)}</strong>
          </div>
          <p className="small sv-muted">Availability and prices are re-checked at checkout. You pay online.</p>
          <button className="btn sv-btn w-100 rounded-pill py-2 mb-2" disabled={items.length === 0} onClick={onCheckout}>
            Go to Checkout
          </button>
          <button className="btn sv-btn-outline w-100 rounded-pill py-2" onClick={onClose}>
            Continue browsing
          </button>
        </div>
      </aside>
    </>
  );
}

export default CartDrawer;