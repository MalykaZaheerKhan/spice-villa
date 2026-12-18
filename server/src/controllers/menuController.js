// server/src/controllers/menuController.js
const pool = require('../config/db');

async function getMenu(req, res) {
  try {
    const { rows } = await pool.query(
      `SELECT m.item_id AS id,
              m.item_name AS name,
              m.description,
              m.price,
              m.image_url AS image,
              m.is_available,
              c.category_name AS category
       FROM menu_items m
       JOIN menu_categories c ON m.category_id = c.category_id
       WHERE c.is_active = TRUE
       ORDER BY c.display_order, m.item_id`
    );
    res.json(rows);
  } catch (err) {
    console.error('getMenu error:', err);
    res.status(500).json({ message: 'Failed to load menu' });
  }
}

async function toggleAvailability(req, res) {
  const { id } = req.params;
  const { is_available } = req.body;
  try {
    const { rows } = await pool.query(
      'UPDATE menu_items SET is_available = $1 WHERE item_id = $2 RETURNING item_id AS id, is_available',
      [Boolean(is_available), id]
    );
    if (!rows[0]) return res.status(404).json({ message: 'Item not found' });
    res.json(rows[0]);
  } catch (err) {
    console.error('toggleAvailability error:', err);
    res.status(500).json({ message: 'Failed to update dish availability' });
  }
}

module.exports = { getMenu, toggleAvailability };