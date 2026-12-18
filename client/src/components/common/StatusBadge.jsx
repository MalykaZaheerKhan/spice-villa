
function StatusBadge({ status }) {
  const normalizedStatus = status?.toLowerCase().replace(/[_\s]+/g, "-");

  const statusClasses = {
    pending: "bg-warning text-dark",
    confirmed: "bg-info text-dark",
    preparing: "bg-primary",
    ready: "bg-success",
    completed: "bg-success",
    cancelled: "bg-danger",
    rejected: "bg-danger",
    "in-progress": "bg-primary",
  };

  const badgeClass =
    statusClasses[normalizedStatus] || "bg-secondary";

  return (
    <span className={`badge ${badgeClass}`}>
      {status || "Unknown"}
    </span>
  );
}

export default StatusBadge;
