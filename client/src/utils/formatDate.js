// formatDate.js - small helpers to show dates and times nicely.
//   formatDate('2026-12-12')               -> "Sat, 12 Dec 2026"
//   formatDate('2026-12-12T14:00:00.000Z') -> "Sat, 12 Dec 2026"
//   formatTime('19:00')                    -> "7:00 pm"

function formatDate(dateString) {
  if (!dateString) return '—';
  const raw = String(dateString).trim();
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw)
    ? new Date(`${raw}T00:00:00`)
    : new Date(raw);

  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatTime(timeString) {
  if (!timeString || !String(timeString).includes(':')) return '—';
  const [hours, minutes] = String(timeString).split(':').map(Number);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return '—';
  const suffix = hours >= 12 ? 'pm' : 'am';
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}:${String(minutes).padStart(2, '0')} ${suffix}`;
}

export default formatDate;