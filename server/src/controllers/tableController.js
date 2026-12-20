// server/src/controllers/tableController.js
const pool = require('../config/db');
const tableRepo = require('../repositories/tableRepository');

async function listTables(req, res) {
  try {
    const rows = await tableRepo.findAllTables();
    res.json(rows);
  } catch (err) {
    console.error('listTables error:', err);
    res.status(500).json({ message: 'Failed to load tables' });
  }
}

async function seatWalkIn(req, res) {
  const { id } = req.params;
  const guestCount = Number(req.body.guest_count);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const table = await tableRepo.findTableForUpdate(client, id);
    if (!table) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Table not found' });
    }
    if (table.status !== 'Available') {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: `Table ${table.table_code} is not available for walk-in (current status: ${table.status}).` });
    }
    if (guestCount > table.capacity) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: `Table ${table.table_code} only seats up to ${table.capacity} guests.`,
      });
    }

    const activeSession = await tableRepo.findActiveSession(id, client);
    if (activeSession) {
      await client.query('ROLLBACK');
      return res.status(409).json({ message: 'Table already has an active dining session.' });
    }

    const clash = await tableRepo.findUpcomingReservationClash(client, id);
    if (clash) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: `Table clashes with upcoming reservation ${clash.booking_ref}.`,
      });
    }

    await tableRepo.updateTableStatus(id, 'Occupied', client);
    const session = await tableRepo.createWalkInSession(client, {
      tableId: id,
      guestCount,
      userId: req.user?.user_id || null,
    });

    await client.query('COMMIT');
    res.status(201).json(session);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23505') {
      return res.status(409).json({ message: 'Table already has an active dining session.' });
    }
    console.error('seatWalkIn error:', err);
    res.status(500).json({ message: 'Failed to seat walk-in guests' });
  } finally {
    client.release();
  }
}

async function updateTableStatus(req, res) {
  const { id } = req.params;
  const { status } = req.body;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const table = await tableRepo.findTableForUpdate(client, id);
    if (!table) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Table not found' });
    }

    if (status === 'Occupied' && table.status !== 'Occupied') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: 'Use walk-in seating or reservation check-in to mark a table Occupied.',
      });
    }

    if (status === 'Available') {
      const activeSession = await tableRepo.findActiveSession(id, client);
      if (activeSession) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          message: 'Cannot mark table Available while a dining session is still open.',
        });
      }

      if (table.status === 'Cleaning') {
        const { rows: lastBillRows } = await client.query(
          `SELECT MAX(b.closed_at) AS last_closed
           FROM dining_sessions ds
           JOIN bills b ON b.session_id = ds.session_id
           WHERE ds.table_id = $1 AND b.status = 'Paid'`,
          [id]
        );
        const lastClosed = lastBillRows[0]?.last_closed;
        if (lastClosed && new Date(lastClosed).getTime() + 15 * 60 * 1000 > Date.now()) {
          await client.query('ROLLBACK');
          return res.status(409).json({
            message: 'Table is still within the 15-minute cleaning buffer and cannot be marked Available yet.',
          });
        }
      }

      const clash = await tableRepo.findUpcomingReservationClash(client, id);
      if (clash && table.status === 'Reserved') {
        await client.query('ROLLBACK');
        return res.status(409).json({
          message: `Cannot mark table Available due to active reservation ${clash.booking_ref}.`,
        });
      }
    }

    const updated = await tableRepo.updateTableStatus(id, status, client);
    await client.query('COMMIT');
    res.json(updated);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('updateTableStatus error:', err);
    res.status(500).json({ message: 'Failed to update table status' });
  } finally {
    client.release();
  }
}

module.exports = { listTables, seatWalkIn, updateTableStatus };
