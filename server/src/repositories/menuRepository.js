// server/src/repositories/menuRepository.js
const pool = require('../config/db');

const MENU_ITEM_SELECT = `
  SELECT m.item_id AS id,
         m.category_id,
         m.item_name AS name,
         m.description,
         m.price,
         m.image_url AS image,
         m.is_available,
         c.category_name AS category
  FROM menu_items m
  JOIN menu_categories c ON m.category_id = c.category_id
`;

async function findAllMenuItems() {
  const { rows } = await pool.query(
    `${MENU_ITEM_SELECT}
     WHERE c.is_active = TRUE
     ORDER BY c.display_order, m.item_id`
  );
  return rows;
}

async function findMenuItemById(id) {
  const { rows } = await pool.query(
    `${MENU_ITEM_SELECT}
     WHERE m.item_id = $1`,
    [id]
  );
  return rows[0] || null;
}

async function findAllCategories() {
  const { rows } = await pool.query(
    `SELECT category_id AS id, category_name AS name, display_order, is_active
     FROM menu_categories
     WHERE is_active = TRUE
     ORDER BY display_order, category_id`
  );
  return rows;
}

async function findCategoryById(id) {
  const { rows } = await pool.query(
    `SELECT category_id AS id, category_name AS name
     FROM menu_categories
     WHERE category_id = $1 AND is_active = TRUE`,
    [id]
  );
  return rows[0] || null;
}

async function findMenuItemsByIds(itemIds, client = pool) {
  const { rows } = await client.query(
    'SELECT item_id, item_name, price, is_available FROM menu_items WHERE item_id = ANY($1::int[])',
    [itemIds]
  );
  return rows;
}

async function createMenuItem({ category_id, name, description, price, image, is_available = true }) {
  const { rows } = await pool.query(
    `INSERT INTO menu_items (category_id, item_name, description, price, image_url, is_available)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING item_id`,
    [category_id, name, description || null, price, image || null, Boolean(is_available)]
  );
  return findMenuItemById(rows[0].item_id);
}

async function updateMenuItem(id, { category_id, name, description, price, image, is_available }) {
  const { rows } = await pool.query(
    `UPDATE menu_items
     SET category_id = $1,
         item_name = $2,
         description = $3,
         price = $4,
         image_url = $5,
         is_available = $6
     WHERE item_id = $7
     RETURNING item_id`,
    [category_id, name, description || null, price, image || null, Boolean(is_available), id]
  );
  if (!rows[0]) return null;
  return findMenuItemById(rows[0].item_id);
}

async function updateAvailability(id, isAvailable) {
  const { rows } = await pool.query(
    'UPDATE menu_items SET is_available = $1 WHERE item_id = $2 RETURNING item_id AS id, is_available',
    [Boolean(isAvailable), id]
  );
  return rows[0] || null;
}

async function deleteMenuItem(id) {
  const { rows } = await pool.query(
    'DELETE FROM menu_items WHERE item_id = $1 RETURNING item_id AS id, item_name AS name',
    [id]
  );
  return rows[0] || null;
}

module.exports = {
  findAllMenuItems,
  findMenuItemById,
  findAllCategories,
  findCategoryById,
  findMenuItemsByIds,
  createMenuItem,
  updateMenuItem,
  updateAvailability,
  deleteMenuItem,
};
