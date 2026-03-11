const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const { getDB } = require('../db/database');

const fs = require('fs');

// Determine local vs production paths
const uploadsDirOriginal = path.join(__dirname, '../public/uploads');
const uploadsDirPersistent = process.env.RENDER_DISK_PATH ? path.join(process.env.RENDER_DISK_PATH, 'uploads') : uploadsDirOriginal;

// Ensure upload directory exists
if (!fs.existsSync(uploadsDirPersistent)) {
    fs.mkdirSync(uploadsDirPersistent, { recursive: true });
}

// Configure Multer for image uploads
const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadsDirPersistent),
    filename: (req, file, cb) => cb(null, Date.now() + '-' + file.originalname)
});
const upload = multer({ storage });

// --- ITEMS API ---

// Get all items
router.get('/items', (req, res) => {
    getDB().all('SELECT * FROM items', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Add an item (Admin)
router.post('/items', upload.single('image'), (req, res) => {
    const { name, category, price, quantity } = req.body;
    const image = req.file ? '/uploads/' + req.file.filename : null;

    getDB().run(
        'INSERT INTO items (name, category, price, quantity, image) VALUES (?, ?, ?, ?, ?)',
        [name, category, price, quantity, image],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID });
        }
    );
});

// Delete an item (Admin)
router.delete('/items/:id', (req, res) => {
    getDB().run('DELETE FROM items WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: this.changes });
    });
});

// Update item stock/price (Admin)
router.put('/items/:id', (req, res) => {
    const { name, category, price, quantity } = req.body;
    getDB().run(
        'UPDATE items SET name = ?, category = ?, price = ?, quantity = ? WHERE id = ?',
        [name, category, price, quantity, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ updated: this.changes });
        }
    );
});

// --- ORDERS API ---

// Submit a new order
router.post('/orders', (req, res) => {
    const { customer_name, phone, address, event_location, event_date, rental_days, total_amount, cartItems } = req.body;
    const db = getDB();

    db.run(
        `INSERT INTO orders 
        (customer_name, phone, address, event_location, event_date, rental_days, total_amount) 
        VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [customer_name, phone, address, event_location, event_date, rental_days, total_amount],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });

            const orderId = this.lastID;

            // Insert order items
            const insertItem = db.prepare('INSERT INTO order_items (order_id, item_id, quantity, price_at_booking) VALUES (?, ?, ?, ?)');
            cartItems.forEach(item => {
                insertItem.run(orderId, item.id, item.cartQuantity, item.price);
            });
            insertItem.finalize();

            res.json({ orderId, status: 'success' });
        }
    );
});

// Get all orders (Admin)
router.get('/orders', (req, res) => {
    getDB().all('SELECT * FROM orders ORDER BY created_at DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Update order status (Admin confirms/rejects)
router.put('/orders/:id/status', (req, res) => {
    const { status } = req.body;
    const orderId = req.params.id;
    const db = getDB();

    db.run('UPDATE orders SET status = ? WHERE id = ?', [status, orderId], function (err) {
        if (err) return res.status(500).json({ error: err.message });

        // If 'confirmed', deduct inventory
        if (status === 'confirmed') {
            db.all('SELECT item_id, quantity FROM order_items WHERE order_id = ?', [orderId], (err, items) => {
                if (!err && items) {
                    const updateItem = db.prepare('UPDATE items SET quantity = quantity - ? WHERE id = ?');
                    items.forEach(item => {
                        updateItem.run(item.quantity, item.item_id);
                    });
                    updateItem.finalize();
                }
            });
        }

        res.json({ updated: this.changes });
    });
});

// Simple Admin Login (Mock for minimal setup, session handled on client side in this simplified version)
router.post('/admin/login', (req, res) => {
    const { username, password } = req.body;
    if (username === 'admin' && password === 'admin123') { // Hardcoded for simplified project
        res.json({ token: 'admin-token-123' });
    } else {
        res.status(401).json({ error: 'Invalid credentials' });
    }
});

module.exports = router;
