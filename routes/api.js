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
    const db = getDB();
    db.all('SELECT * FROM items', [], (err, items) => {
        if (err) return res.status(500).json({ error: err.message });
        
        db.all('SELECT * FROM item_variations', [], (err, variations) => {
            if (err) return res.status(500).json({ error: err.message });
            
            // Attach variations to each item
            items.forEach(item => {
                item.variations = variations.filter(v => v.item_id === item.id);
            });
            
            res.json(items);
        });
    });
});

// Add an item (Admin)
router.post('/items', upload.single('image'), (req, res) => {
    const { name, category, price, quantity, has_variations } = req.body;
    const hasVarInt = has_variations === 'true' ? 1 : 0;
    let variations = [];
    try {
        if (req.body.variations) variations = JSON.parse(req.body.variations);
    } catch(e) {}
    
    const image = req.file ? '/uploads/' + req.file.filename : null;

    const db = getDB();
    db.run(
        'INSERT INTO items (name, category, price, quantity, image, has_variations) VALUES (?, ?, ?, ?, ?, ?)',
        [name, category, price, quantity, image, hasVarInt],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            
            const itemId = this.lastID;
            if (hasVarInt && variations.length > 0) {
                const insertVar = db.prepare('INSERT INTO item_variations (item_id, size_label, price) VALUES (?, ?, ?)');
                variations.forEach(v => {
                    insertVar.run(itemId, v.sizeLabel, v.price);
                });
                insertVar.finalize();
            }
            
            res.json({ id: itemId });
        }
    );
});

// Delete an item (Admin)
router.delete('/items/:id', (req, res) => {
    const db = getDB();
    db.run('DELETE FROM item_variations WHERE item_id = ?', [req.params.id], (err) => {
        db.run('DELETE FROM items WHERE id = ?', [req.params.id], function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ deleted: this.changes });
        });
    });
});

// Update item stock/price (Admin)
router.put('/items/:id', (req, res) => {
    const { name, category, price, quantity, has_variations, variations } = req.body;
    const hasVarInt = has_variations ? 1 : 0;
    const db = getDB();
    
    db.run(
        'UPDATE items SET name = ?, category = ?, price = ?, quantity = ?, has_variations = ? WHERE id = ?',
        [name, category, price, quantity, hasVarInt, req.params.id],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            
            // Replace variations
            db.run('DELETE FROM item_variations WHERE item_id = ?', [req.params.id], (err) => {
                if (hasVarInt && variations && variations.length > 0) {
                    const insertVar = db.prepare('INSERT INTO item_variations (item_id, size_label, price) VALUES (?, ?, ?)');
                    variations.forEach(v => {
                        insertVar.run(req.params.id, v.sizeLabel, v.price);
                    });
                    insertVar.finalize();
                }
                res.json({ updated: true });
            });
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

// ============================================
// GALLERY API (PAST EVENTS)
// ============================================

// Get all gallery images
router.get('/gallery', (req, res) => {
    const db = getDB();
    db.all('SELECT * FROM events_gallery ORDER BY created_at DESC', [], (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

// Add a gallery image (Admin)
router.post('/gallery', upload.single('image'), (req, res) => {
    const { event_name } = req.body;
    
    if (!req.file) {
        return res.status(400).json({ error: 'Image file is required' });
    }
    
    const image_path = '/uploads/' + req.file.filename;

    const db = getDB();
    db.run(
        'INSERT INTO events_gallery (event_name, image_path) VALUES (?, ?)',
        [event_name, image_path],
        function (err) {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ id: this.lastID, event_name, image_path });
        }
    );
});

// Delete a gallery image (Admin)
router.delete('/gallery/:id', (req, res) => {
    const db = getDB();
    db.run('DELETE FROM events_gallery WHERE id = ?', [req.params.id], function (err) {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ deleted: this.changes });
    });
});

module.exports = router;
