// client/src/pages/staff/Tables.jsx
import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import StaffSidebar from '../../components/layout/StaffSidebar';
import TableTile from '../../components/staff/TableTile';
import {
  getTables,
  seatWalkInTable,
  updateTableStatus,
} from '../../api/tables';
import useAuth from '../../hooks/useAuth';
import usePolling from '../../hooks/usePolling';

const TABLE_STATUSES = ['Available', 'Reserved', 'Occupied', 'Cleaning', 'Blocked'];

function normalizeTable(t) {
  return {
    ...t,
    id: t.table_id,
    name: t.table_code,
    area: (t.area_name || '').toLowerCase(),
    note: t.session_id
      ? `${t.session_type || 'Session'} (${t.active_guests || 0} guests)`
      : '',
  };
}

function Tables() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const role = user?.role || 'receptionist';

  const [tables, setTables] = useState([]);
  const [selectedTableId, setSelectedTableId] = useState(null);
  const [areaFilter, setAreaFilter] = useState('all'); // 'all' | 'indoor' | 'outdoor'
  const [walkInGuests, setWalkInGuests] = useState('2');
  const [statusChoice, setStatusChoice] = useState('Available');
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const fetchTables = useCallback(async () => {
    try {
      const data = await getTables();
      const normalized = (Array.isArray(data) ? data : []).map(normalizeTable);
      setTables(normalized);
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to load tables.',
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    getTables()
      .then((data) => {
        if (cancelled) return;
        const normalized = (Array.isArray(data) ? data : []).map(normalizeTable);
        setTables(normalized);
      })
      .catch((err) => {
        if (cancelled) return;
        setMessage({
          type: 'danger',
          text: err.response?.data?.message || 'Failed to load tables.',
        });
      });

    return () => {
      cancelled = true;
    };
  }, []);

  usePolling(fetchTables, 10000);

  const selectedTable = tables.find((t) => t.id === selectedTableId) || null;

  const handleSeatWalkIn = async (e) => {
    e.preventDefault();
    if (!selectedTable || actionLoading) return;

    setActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      await seatWalkInTable(selectedTable.id, {
        guest_count: Math.max(1, Number(walkInGuests) || 2),
      });
      setMessage({
        type: 'success',
        text: `Walk-in party seated at ${selectedTable.name}.`,
      });
      await fetchTables();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to seat walk-in guests.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const handleStatusChange = async (newStatus) => {
    if (!selectedTable || actionLoading) return;

    setActionLoading(true);
    setMessage({ type: '', text: '' });
    try {
      const updated = await updateTableStatus(selectedTable.id, newStatus);
      setMessage({
        type: 'success',
        text: `Table ${selectedTable.name} updated to ${updated.status || newStatus}.`,
      });
      await fetchTables();
    } catch (err) {
      setMessage({
        type: 'danger',
        text: err.response?.data?.message || 'Failed to update table status.',
      });
    } finally {
      setActionLoading(false);
    }
  };

  const filteredTables =
    areaFilter === 'all' ? tables : tables.filter((t) => t.area === areaFilter);

  return (
    <div className="container-fluid">
      <div className="row min-vh-100">
        <div className="col-12 col-md-3 col-lg-2 p-0">
          <StaffSidebar
            role={role}
            onLogout={() => {
              if (typeof logout === 'function') logout();
              navigate('/login');
            }}
          />
        </div>

        <main className="col-12 col-md-9 col-lg-10 p-4">
          <div className="d-flex flex-wrap justify-content-between align-items-center mb-3">
            <div>
              <h2 className="mb-1">
                Floor <span className="sv-accent">Tables</span>
              </h2>
              <p className="small sv-muted mb-0">
                Live floor view with walk-in seating and status management.
              </p>
            </div>

            <div className="d-flex gap-2 mt-2 mt-md-0">
              {['all', 'indoor', 'outdoor'].map((area) => (
                <button
                  key={area}
                  type="button"
                  className={`sv-pill text-capitalize ${areaFilter === area ? 'sv-pill-on' : ''}`}
                  onClick={() => setAreaFilter(area)}
                >
                  {area}
                </button>
              ))}
            </div>
          </div>

          {/* Color Legend */}
          <div className="d-flex flex-wrap gap-2 mb-4 small">
            <span className="sv-status sv-status-green">Available</span>
            <span className="sv-status sv-status-saffron">Reserved</span>
            <span className="sv-status sv-status-red">Occupied</span>
            <span className="sv-status sv-status-slate">Cleaning (15m)</span>
            <span className="sv-status sv-status-grey">Blocked</span>
          </div>

          {message.text && (
            <div className={`alert alert-${message.type} small`}>{message.text}</div>
          )}

          <div className="row g-4">
            {/* Tiles Grid */}
            <div className="col-12 col-lg-8">
              <div className="row g-3">
                {filteredTables.map((table) => (
                  <div className="col-6 col-sm-4 col-xl-3" key={table.id}>
                    <TableTile
                      table={table}
                      selected={selectedTable?.id === table.id}
                      onClick={() => {
                        setSelectedTableId(table.id);
                        setStatusChoice(table.status);
                        setWalkInGuests(String(Math.min(2, table.capacity || 2)));
                        setMessage({ type: '', text: '' });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Table Action Panel */}
            <div className="col-12 col-lg-4">
              {selectedTable ? (
                <div className="card sv-card p-4">
                  <h4 className="mb-1">{selectedTable.name}</h4>
                  <p className="small sv-muted text-capitalize mb-3">
                    {selectedTable.area} &bull; {selectedTable.capacity} seats &bull; Status:{' '}
                    <strong>{selectedTable.status}</strong>
                  </p>

                  {selectedTable.note && (
                    <div className="alert alert-light border small py-2 mb-3">
                      {selectedTable.note}
                    </div>
                  )}

                  {/* Walk-in seating (when Available) */}
                  {selectedTable.status === 'Available' && (
                    <form onSubmit={handleSeatWalkIn} className="mb-3 pb-3 border-bottom">
                      <label className="form-label small fw-medium" htmlFor="walkInCount">
                        Seat Walk-in Guests
                      </label>
                      <div className="input-group input-group-sm mb-2">
                        <input
                          id="walkInCount"
                          type="number"
                          min="1"
                          max={selectedTable.capacity}
                          className="form-control"
                          value={walkInGuests}
                          onChange={(e) => setWalkInGuests(e.target.value)}
                          disabled={actionLoading}
                        />
                        <button
                          type="submit"
                          className="btn sv-btn"
                          disabled={actionLoading}
                        >
                          {actionLoading ? 'Seating...' : 'Seat Walk-in'}
                        </button>
                      </div>
                    </form>
                  )}

                  {/* Quick Block / Unblock */}
                  {selectedTable.status === 'Available' && (
                    <button
                      type="button"
                      className="btn sv-btn-outline btn-sm w-100 rounded-pill mb-3"
                      disabled={actionLoading}
                      onClick={() => handleStatusChange('Blocked')}
                    >
                      Block Table
                    </button>
                  )}

                  {selectedTable.status === 'Blocked' && (
                    <button
                      type="button"
                      className="btn sv-btn btn-sm w-100 rounded-pill mb-3"
                      disabled={actionLoading}
                      onClick={() => handleStatusChange('Available')}
                    >
                      Unblock Table
                    </button>
                  )}

                  {/* General status transition */}
                  <div>
                    <label className="form-label small fw-medium" htmlFor="tableStatusSelect">
                      Update Table Status
                    </label>
                    <div className="input-group input-group-sm">
                      <select
                        id="tableStatusSelect"
                        className="form-select"
                        value={statusChoice}
                        onChange={(e) => setStatusChoice(e.target.value)}
                        disabled={actionLoading}
                      >
                        {TABLE_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        className="btn sv-btn-outline"
                        disabled={actionLoading || statusChoice === selectedTable.status}
                        onClick={() => handleStatusChange(statusChoice)}
                      >
                        Apply
                      </button>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="card sv-card p-4 text-center sv-muted">
                  Click any table tile to inspect its status, seat walk-ins, or update status.
                </div>
              )}
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

export default Tables;
