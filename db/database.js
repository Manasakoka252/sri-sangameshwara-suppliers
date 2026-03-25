const { Pool } = require("pg");

const pool = new Pool({
  connectionString:
    process.env.DATABASE_URL ||
    "postgresql://postgres.clhafidhzipdbqifpcct:Manasakanth%4025@aws-1-ap-northeast-2.pooler.supabase.com:6543/postgres?pgbouncer=true",
  ssl: {
    rejectUnauthorized: false,
  },
});

const initDB = () => {
  return new Promise(async (resolve, reject) => {
    try {
      // Create Items Table
      await pool.query(`CREATE TABLE IF NOT EXISTS items (
                id SERIAL PRIMARY KEY,
                name TEXT NOT NULL,
                category TEXT NOT NULL,
                price REAL NOT NULL,
                quantity INTEGER NOT NULL,
                image TEXT,
                has_variations INTEGER DEFAULT 0
            )`);
      await pool.query(`ALTER TABLE items ENABLE ROW LEVEL SECURITY;`);

      // Create Item Variations Table
      await pool.query(`CREATE TABLE IF NOT EXISTS item_variations (
                id SERIAL PRIMARY KEY,
                item_id INTEGER,
                size_label TEXT NOT NULL,
                price REAL NOT NULL,
                FOREIGN KEY(item_id) REFERENCES items(id) ON DELETE CASCADE
            )`);
      await pool.query(`ALTER TABLE item_variations ENABLE ROW LEVEL SECURITY;`);

      // Create Orders Table
      await pool.query(`CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                customer_name TEXT NOT NULL,
                phone TEXT NOT NULL,
                address TEXT NOT NULL,
                event_location TEXT NOT NULL,
                event_date TEXT NOT NULL,
                rental_days INTEGER NOT NULL,
                total_amount REAL NOT NULL,
                status TEXT DEFAULT 'pending',
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`);
      await pool.query(`ALTER TABLE orders ENABLE ROW LEVEL SECURITY;`);

      // Create Events Gallery Table
      await pool.query(`CREATE TABLE IF NOT EXISTS events_gallery (
                id SERIAL PRIMARY KEY,
                event_name TEXT NOT NULL,
                image_path TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`);
      await pool.query(`ALTER TABLE events_gallery ENABLE ROW LEVEL SECURITY;`);

      // Create Order_Items Table (Many-to-Many mapping with quantities)
      await pool.query(`CREATE TABLE IF NOT EXISTS order_items (
                order_id INTEGER,
                item_id INTEGER,
                quantity INTEGER,
                price_at_booking REAL,
                FOREIGN KEY(order_id) REFERENCES orders(id),
                FOREIGN KEY(item_id) REFERENCES items(id)
            )`);
      await pool.query(`ALTER TABLE order_items ENABLE ROW LEVEL SECURITY;`);

      console.log("PostgreSQL Database initialized successfully with RLS enabled");
      resolve();
    } catch (err) {
      console.error("Error initializing PostgreSQL database:", err);
      reject(err);
    }
  });
};

const getDB = () => pool;

module.exports = { initDB, getDB };
