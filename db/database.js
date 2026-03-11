const sqlite3 = require('sqlite3').verbose();
const path = require('path');

// If running on Render, use the persistent disk path. Otherwise, stick to the local folder.
const diskPath = process.env.RENDER_DISK_PATH || __dirname;
const dbPath = path.resolve(diskPath, 'shop.sqlite');
const db = new sqlite3.Database(dbPath);

const initDB = () => {
    return new Promise((resolve, reject) => {
        db.serialize(() => {
            // Create Items Table
            db.run(`CREATE TABLE IF NOT EXISTS items (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                price REAL NOT NULL,
                quantity INTEGER NOT NULL,
                image TEXT,
                has_variations INTEGER DEFAULT 0
            )`, (err) => {
                if (err) reject(err);
                
                // Attempt to add column for existing databases (fails silently if exists)
                db.run("ALTER TABLE items ADD COLUMN has_variations INTEGER DEFAULT 0", () => {});
            });

            // Create Item Variations Table
            db.run(`CREATE TABLE IF NOT EXISTS item_variations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                item_id INTEGER,
                size_label TEXT NOT NULL,
                price REAL NOT NULL,
                FOREIGN KEY(item_id) REFERENCES items(id) ON DELETE CASCADE
            )`, (err) => {
                if (err) reject(err);
            });

            // Create Orders Table
            db.run(`CREATE TABLE IF NOT EXISTS orders (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                customer_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                address TEXT NOT NULL,
                event_location TEXT NOT NULL,
                event_date TEXT NOT NULL,
                rental_days INTEGER NOT NULL,
                total_amount REAL NOT NULL,
                status TEXT DEFAULT 'pending',
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`, (err) => {
                if (err) reject(err);
            });

            // Create Events Gallery Table
            db.run(`CREATE TABLE IF NOT EXISTS events_gallery (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_name TEXT NOT NULL,
                image_path TEXT NOT NULL,
                created_at DATETIME DEFAULT CURRENT_TIMESTAMP
            )`, (err) => {
                if (err) reject(err);
            });

            // Create Order_Items Table (Many-to-Many mapping with quantities)
            db.run(`CREATE TABLE IF NOT EXISTS order_items (
                order_id INTEGER,
                item_id INTEGER,
                quantity INTEGER,
                price_at_booking REAL,
                FOREIGN KEY(order_id) REFERENCES orders(id),
                FOREIGN KEY(item_id) REFERENCES items(id)
            )`, (err) => {
                if (err) reject(err);
                resolve();
            });
        });
    });
};

const getDB = () => db;

module.exports = { initDB, getDB };
