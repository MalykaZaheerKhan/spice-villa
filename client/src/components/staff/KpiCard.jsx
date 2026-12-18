// KpiCard.jsx - one number card on the staff Dashboard (e.g. "New orders today: 12").
// Props:
//   label : text above the number
//   value : the number (or text) to show
//   note  : optional small text under the number

function KpiCard({ label, value, note }) {
  return (
    <div className="card sv-card p-3 h-100">
      <small className="sv-muted">{label}</small>
      <div className="fs-2 fw-bold sv-accent">{value}</div>
      {note && <small className="sv-muted">{note}</small>}
    </div>
  );
}

export default KpiCard;