// server/src/controllers/billingController.js
const billingService = require('../services/billingService');

async function listBills(req, res) {
  try {
    const rows = await billingService.listBills();
    res.json(rows);
  } catch (err) {
    console.error('listBills error:', err);
    res.status(500).json({ message: 'Failed to load bills' });
  }
}

async function generateBill(req, res) {
  try {
    const bill = await billingService.generateBill(req.body.session_id);
    res.json(bill);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('generateBill error:', err);
    res.status(500).json({ message: 'Failed to generate bill' });
  }
}

async function payBill(req, res) {
  try {
    const result = await billingService.payBill(req.params.id, req.body.method, req.user);
    res.json(result);
  } catch (err) {
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    console.error('payBill error:', err);
    res.status(500).json({ message: 'Failed to record payment' });
  }
}

module.exports = { listBills, generateBill, payBill };
