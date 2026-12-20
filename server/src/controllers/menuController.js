// server/src/controllers/menuController.js
const menuRepo = require('../repositories/menuRepository');

async function getMenu(req, res) {
  try {
    const rows = await menuRepo.findAllMenuItems();
    res.json(rows);
  } catch (err) {
    console.error('getMenu error:', err);
    res.status(500).json({ message: 'Failed to load menu' });
  }
}

async function getCategories(req, res) {
  try {
    const rows = await menuRepo.findAllCategories();
    res.json(rows);
  } catch (err) {
    console.error('getCategories error:', err);
    res.status(500).json({ message: 'Failed to load menu categories' });
  }
}

async function createMenuItem(req, res) {
  try {
    const category = await menuRepo.findCategoryById(req.body.category_id);
    if (!category) {
      return res.status(400).json({ message: 'Selected category does not exist' });
    }

    const created = await menuRepo.createMenuItem(req.body);
    res.status(201).json(created);
  } catch (err) {
    console.error('createMenuItem error:', err);
    res.status(500).json({ message: 'Failed to create menu item' });
  }
}

async function updateMenuItem(req, res) {
  const { id } = req.params;
  try {
    const category = await menuRepo.findCategoryById(req.body.category_id);
    if (!category) {
      return res.status(400).json({ message: 'Selected category does not exist' });
    }

    const updated = await menuRepo.updateMenuItem(id, req.body);
    if (!updated) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.json(updated);
  } catch (err) {
    console.error('updateMenuItem error:', err);
    res.status(500).json({ message: 'Failed to update menu item' });
  }
}

async function toggleAvailability(req, res) {
  const { id } = req.params;
  const { is_available } = req.body;
  try {
    const updated = await menuRepo.updateAvailability(id, is_available);
    if (!updated) return res.status(404).json({ message: 'Item not found' });
    res.json(updated);
  } catch (err) {
    console.error('toggleAvailability error:', err);
    res.status(500).json({ message: 'Failed to update dish availability' });
  }
}

async function deleteMenuItem(req, res) {
  const { id } = req.params;
  try {
    const deleted = await menuRepo.deleteMenuItem(id);
    if (!deleted) {
      return res.status(404).json({ message: 'Menu item not found' });
    }
    res.json({ message: `"${deleted.name}" deleted`, id: deleted.id });
  } catch (err) {
    if (err.code === '23503') {
      return res.status(409).json({
        message:
          'Cannot delete this dish because it is referenced by existing orders. Mark it Unavailable instead.',
      });
    }
    console.error('deleteMenuItem error:', err);
    res.status(500).json({ message: 'Failed to delete menu item' });
  }
}

module.exports = {
  getMenu,
  getCategories,
  createMenuItem,
  updateMenuItem,
  toggleAvailability,
  deleteMenuItem,
};
