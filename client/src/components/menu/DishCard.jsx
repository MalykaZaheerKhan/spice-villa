// DishCard.jsx - one dish on the Menu page (and Popular Dishes on Home).
// Props:
//   dish       : { id, name, description, price, image, tag, available }
//   quantity   : how many of this dish are in the cart (0 = not in cart)
//   onAdd      : called when "Add" is clicked
//   onIncrease : called when "+" is clicked
//   onDecrease : called when "-" is clicked
import { useState } from 'react';                       // ADDED
import formatPrice from '../../utils/formatPrice';

function DishCard({ dish, quantity = 0, onAdd, onIncrease, onDecrease }) {
  const available = dish.is_available ?? dish.available ?? true;
  const unavailable = !available;
  const price = Number(dish.price) || 0;
  const [imgFailed, setImgFailed] = useState(false);    // ADDED: true if the photo file is missing

  return (
    <div className={`card sv-card h-100 ${unavailable ? 'sv-dim' : ''}`}>
      {/* ---------- 1. Photo (placeholder if the dish has no image or the file is missing) ---------- */}
      {dish.image && !imgFailed ? (
        <div className="ratio ratio-4x3">
          <img
            src={dish.image}
            alt={dish.name}
            className="object-fit-cover"
            onError={() => setImgFailed(true)}           // ADDED
          />
        </div>
      ) : (
        <div className="sv-photo ratio ratio-4x3"><div>[Dish photo]</div></div>
      )}

      <div className="card-body">
        {/* ---------- 2. Tag ---------- */}
        {unavailable ? (
          <span className="badge bg-secondary mb-2">Unavailable</span>
        ) : (
          dish.tag && <span className="badge sv-tag mb-2">{dish.tag}</span>
        )}

        {/* ---------- 3. Name + description ---------- */}
        <h5>{dish.name}</h5>
        <p className="small sv-muted">{dish.description}</p>

        {/* ---------- 4. Price + Add button / quantity stepper ---------- */}
        <div className="d-flex justify-content-between align-items-center">
          {/* ADDED: shows the placeholder until a real price is set */}
          <strong className="sv-accent">
            {price > 0 ? formatPrice(price) : '[Rs. ---]'}
          </strong>

          {unavailable ? (
            <button className="btn btn-sm btn-secondary rounded-pill px-3" disabled>Add</button>
          ) : quantity === 0 ? (
            <button className="btn btn-sm sv-btn rounded-pill px-3" onClick={onAdd}>Add</button>
          ) : (
            <div className="sv-stepper">
              <button type="button" onClick={onDecrease}>&minus;</button>
              <span>{quantity}</span>
              <button type="button" onClick={onIncrease}>+</button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default DishCard;