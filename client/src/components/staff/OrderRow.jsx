// OrderRow.jsx - one row in the Orders queue table (staff side).
// Put it INSIDE <tbody> of a table:  <tbody>{orders.map(o => <OrderRow key={o.orderId} order={o} />)}</tbody>
// Props:
//   order    : { orderId, createdAt, fulfilment, items: [{ name, quantity }], total, status }
//   selected : true = highlight the row
//   onView   : called with the order when "View" is clicked
import StatusBadge from '../common/StatusBadge';
import formatPrice from '../../utils/formatPrice';

function OrderRow({ order, selected = false, onView }) {
  // items text, e.g. "Dish A x2, Dish B x1"
  const itemsText = order.items.map((item) => `${item.name} x${item.quantity}`).join(', ');
  // total number of pieces
  const totalQty = order.items.reduce((sum, item) => sum + item.quantity, 0);
  // time, e.g. "7:05 pm"
  const time = new Date(order.createdAt).toLocaleTimeString('en-GB', {
    hour: 'numeric', minute: '2-digit', hour12: true,
  });

  return (
    <tr className={selected ? 'sv-row-selected' : ''}>
      <td className="fw-semibold">{order.orderId}</td>
      <td>{time}</td>
      <td className="text-capitalize">{order.fulfilment}</td>
      <td>{itemsText}</td>
      <td>{totalQty}</td>
      <td>{formatPrice(order.total)}</td>
      <td><StatusBadge status={order.status} /></td>
      <td>
        <button type="button" className="btn btn-link btn-sm sv-accent p-0" onClick={() => onView(order)}>
          View
        </button>
      </td>
    </tr>
  );
}

export default OrderRow;