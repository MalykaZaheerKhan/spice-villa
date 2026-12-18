// TableTile.jsx - one coloured tile for a table on the staff Tables / Reception page.
// The colour comes from the status: Available, Reserved, Occupied, Cleaning, Blocked.
// Props:
//   table    : { name, capacity, area, status, note }   (note = small extra line, e.g. "7:00 pm")
//   selected : true = draw an outline around the tile
//   onClick  : called when the tile is clicked (staff open the table actions)

function TableTile({ table, selected = false, onClick }) {
  // "Available" -> "sv-tile-available" (colours are in theme.css, section 13)
  const colorClass = `sv-tile-${table.status.toLowerCase()}`;

  return (
    <button
      type="button"
      className={`sv-tile ${colorClass} ${selected ? 'sv-tile-selected' : ''} w-100 text-start`}
      onClick={onClick}
    >
      {/* ---------- 1. Table name + seats ---------- */}
      <div className="d-flex justify-content-between">
        <strong className="fs-5">{table.name}</strong>
        <small>{table.capacity} seats</small>
      </div>

      {/* ---------- 2. Area ---------- */}
      <div className="small text-capitalize">{table.area}</div>

      {/* ---------- 3. Status + note ---------- */}
      <div className="mt-2 fw-semibold">{table.status}</div>
      {table.note && <small>{table.note}</small>}
    </button>
  );
}

export default TableTile;