const express = require("express");
const router = express.Router();
const multer = require("multer");
const { CloudinaryStorage } = require("multer-storage-cloudinary");
const cloudinary = require("cloudinary").v2;
const path = require("path");
const { getDB } = require("../db/database");
require("dotenv").config();

// Configure Cloudinary
cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "dbemzj5th",
  api_key: process.env.CLOUDINARY_API_KEY || "795447794756588",
  api_secret:
    process.env.CLOUDINARY_API_SECRET || "5zoF1GmT_ZRJ8ptTrIyOLPG-diA",
});

const storage = new CloudinaryStorage({
  cloudinary: cloudinary,
  params: {
    folder: "shop_uploads",
    allowed_formats: ["jpg", "jpeg", "png", "webp"],
  },
});
const upload = multer({ storage });

// --- ITEMS API ---

// Get all items
router.get("/items", async (req, res) => {
  const db = getDB();
  try {
    const { rows: items } = await db.query("SELECT * FROM items");
    const { rows: variations } = await db.query(
      "SELECT * FROM item_variations",
    );

    // Attach variations to each item
    items.forEach((item) => {
      item.variations = variations.filter((v) => v.item_id === item.id);
    });

    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add an item (Admin)
router.post("/items", upload.single("image"), async (req, res) => {
  const { name, category, price, quantity, has_variations } = req.body;
  const hasVarInt = has_variations === "true" ? 1 : 0;
  let variations = [];
  try {
    if (req.body.variations) variations = JSON.parse(req.body.variations);
  } catch (e) {}

  const image = req.file ? req.file.path : null;

  const db = getDB();
  try {
    const { rows } = await db.query(
      "INSERT INTO items (name, category, price, quantity, image, has_variations) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [name, category, price, quantity, image, hasVarInt],
    );
    const itemId = rows[0].id;

    if (hasVarInt && variations.length > 0) {
      for (let v of variations) {
        await db.query(
          "INSERT INTO item_variations (item_id, size_label, price) VALUES ($1, $2, $3)",
          [itemId, v.sizeLabel, v.price],
        );
      }
    }

    res.json({ id: itemId });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete an item (Admin)
router.delete("/items/:id", async (req, res) => {
  const db = getDB();
  try {
    await db.query("DELETE FROM item_variations WHERE item_id = $1", [
      req.params.id,
    ]);
    const result = await db.query("DELETE FROM items WHERE id = $1", [
      req.params.id,
    ]);
    res.json({ deleted: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update item stock/price (Admin)
router.put("/items/:id", async (req, res) => {
  const { name, category, price, quantity, has_variations, variations } =
    req.body;
  const hasVarInt = has_variations ? 1 : 0;
  const db = getDB();

  try {
    await db.query(
      "UPDATE items SET name = $1, category = $2, price = $3, quantity = $4, has_variations = $5 WHERE id = $6",
      [name, category, price, quantity, hasVarInt, req.params.id],
    );

    // Replace variations
    await db.query("DELETE FROM item_variations WHERE item_id = $1", [
      req.params.id,
    ]);
    if (hasVarInt && variations && variations.length > 0) {
      for (let v of variations) {
        await db.query(
          "INSERT INTO item_variations (item_id, size_label, price) VALUES ($1, $2, $3)",
          [req.params.id, v.sizeLabel, v.price],
        );
      }
    }
    res.json({ updated: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// --- ORDERS API ---

// Submit a new order
router.post("/orders", async (req, res) => {
  const {
    customer_name,
    phone,
    address,
    event_location,
    event_date,
    rental_days,
    total_amount,
    cartItems,
  } = req.body;
  const db = getDB();

  try {
    const { rows } = await db.query(
      `INSERT INTO orders 
            (customer_name, phone, address, event_location, event_date, rental_days, total_amount) 
            VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id`,
      [
        customer_name,
        phone,
        address,
        event_location,
        event_date,
        rental_days,
        total_amount,
      ],
    );
    const orderId = rows[0].id;

    // Insert order items
    for (let item of cartItems) {
      await db.query(
        "INSERT INTO order_items (order_id, item_id, quantity, price_at_booking) VALUES ($1, $2, $3, $4)",
        [orderId, item.id, item.cartQuantity, item.price],
      );
    }

    res.json({ orderId, status: "success" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get all orders (Admin)
router.get("/orders", async (req, res) => {
  try {
    const { rows } = await getDB().query(
      "SELECT * FROM orders ORDER BY created_at DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update order status (Admin confirms/rejects)
router.put("/orders/:id/status", async (req, res) => {
  const { status } = req.body;
  const orderId = req.params.id;
  const db = getDB();

  try {
    const result = await db.query(
      "UPDATE orders SET status = $1 WHERE id = $2",
      [status, orderId],
    );

    // If 'confirmed', deduct inventory
    if (status === "confirmed") {
      const { rows: items } = await db.query(
        "SELECT item_id, quantity FROM order_items WHERE order_id = $1",
        [orderId],
      );
      for (let item of items) {
        await db.query(
          "UPDATE items SET quantity = quantity - $1 WHERE id = $2",
          [item.quantity, item.item_id],
        );
      }
    }

    res.json({ updated: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Simple Admin Login (Mock for minimal setup, session handled on client side in this simplified version)
router.post("/admin/login", (req, res) => {
  const username = (req.body.username || "").trim().toLowerCase();
  const password = (req.body.password || "").trim();
  
  if (username === "admin" && password === "admin123") {
    // Hardcoded for simplified project
    res.json({ token: "admin-token-123" });
  } else {
    res.status(401).json({ error: "Invalid credentials" });
  }
});

// ============================================
// GALLERY API (PAST EVENTS)
// ============================================

// Get all gallery images
router.get("/gallery", async (req, res) => {
  try {
    const { rows } = await getDB().query(
      "SELECT * FROM events_gallery ORDER BY created_at DESC",
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a gallery image (Admin)
router.post("/gallery", upload.single("image"), async (req, res) => {
  const { event_name } = req.body;

  if (!req.file) {
    return res.status(400).json({ error: "Image file is required" });
  }

  const image_path = req.file.path;

  const db = getDB();
  try {
    const { rows } = await db.query(
      "INSERT INTO events_gallery (event_name, image_path) VALUES ($1, $2) RETURNING id",
      [event_name, image_path],
    );
    res.json({ id: rows[0].id, event_name, image_path });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Delete a gallery image (Admin)
router.delete("/gallery/:id", async (req, res) => {
  try {
    const result = await getDB().query(
      "DELETE FROM events_gallery WHERE id = $1",
      [req.params.id],
    );
    res.json({ deleted: result.rowCount });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
