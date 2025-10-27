const express = require('express');
const cors = require('cors');
const sqlite3 = require('sqlite3').verbose();
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 5000;

// Enhanced CORS configuration
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());

// Initialize SQLite Database
const db = new sqlite3.Database(':memory:');

// Initialize database tables with enhanced schema
db.serialize(() => {
  // Products table with additional fields
  db.run(`CREATE TABLE products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    original_price DECIMAL(10,2),
    image TEXT,
    description TEXT,
    category TEXT,
    rating DECIMAL(2,1),
    featured BOOLEAN DEFAULT 0
  )`);

  // Cart table
  db.run(`CREATE TABLE cart (
    id TEXT PRIMARY KEY,
    productId INTEGER,
    quantity INTEGER,
    addedAt DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(productId) REFERENCES products(id)
  )`);

  // Insert enhanced sample products with INR prices
  const products = [
    { 
      name: 'Quantum Wireless Headphones', 
      price: 10999,
      original_price: 13299,
      description: 'Premium noise-cancelling headphones with 30hr battery life and crystal clear audio',
      category: 'Audio',
      rating: 4.8,
      featured: 1
    },
    { 
      name: 'Nexus Smart Watch', 
      price: 20749,
      original_price: 24899,
      description: 'Advanced health monitoring with ECG, GPS, and always-on display',
      category: 'Wearables',
      rating: 4.6,
      featured: 1
    },
    { 
      name: 'Voyager Laptop Backpack', 
      price: 6649,
      original_price: 8299,
      description: 'Weather-resistant backpack with dedicated laptop compartment and USB charging port',
      category: 'Accessories',
      rating: 4.4,
      featured: 0
    },
    { 
      name: 'HyperDrive USB-C Hub', 
      price: 4149,
      original_price: 5809,
      description: '7-in-1 multiport adapter with 4K HDMI, USB 3.0, and 100W PD charging',
      category: 'Electronics',
      rating: 4.7,
      featured: 0
    },
    { 
      name: 'Mechanical Pro Keyboard', 
      price: 7469,
      original_price: 9959,
      description: 'RGB mechanical keyboard with Cherry MX switches and programmable macros',
      category: 'Accessories',
      rating: 4.9,
      featured: 1
    },
    { 
      name: 'Precision Wireless Mouse', 
      price: 4979,
      original_price: 6639,
      description: 'Ergonomic wireless mouse with 16000 DPI and 6 programmable buttons',
      category: 'Accessories',
      rating: 4.5,
      featured: 0
    },
    { 
      name: 'Armor Phone Case', 
      price: 2904,
      original_price: 4149,
      description: 'Military-grade protection with MagSafe compatibility and anti-yellowing coating',
      category: 'Accessories',
      rating: 4.3,
      featured: 0
    },
    { 
      name: 'PowerCore Portable Charger', 
      price: 6639,
      original_price: 8299,
      description: '20000mAh power bank with 45W PD fast charging and digital display',
      category: 'Electronics',
      rating: 4.6,
      featured: 0
    },
    { 
      name: 'Crystal 4K Webcam', 
      price: 10789,
      original_price: 13279,
      description: '4K UHD webcam with HDR, auto-focus, and built-in privacy shutter',
      category: 'Electronics',
      rating: 4.7,
      featured: 1
    },
    { 
      name: 'Zen Bluetooth Speaker', 
      price: 12449,
      original_price: 16599,
      description: '360° immersive sound with IPX7 waterproof rating and 24hr battery',
      category: 'Audio',
      rating: 4.8,
      featured: 0
    }
  ];

  const stmt = db.prepare("INSERT INTO products (name, price, original_price, description, category, rating, featured) VALUES (?, ?, ?, ?, ?, ?, ?)");
  products.forEach(product => {
    stmt.run(product.name, product.price, product.original_price, product.description, product.category, product.rating, product.featured);
  });
  stmt.finalize();
});

// Enhanced Routes with better error handling

// GET /api/products - Get all products with optional featured filter
app.get('/api/products', (req, res) => {
  const { featured } = req.query;
  let query = "SELECT * FROM products";
  let params = [];

  if (featured === 'true') {
    query += " WHERE featured = 1";
  }

  query += " ORDER BY featured DESC, rating DESC";

  db.all(query, params, (err, rows) => {
    if (err) {
      console.error('Database error:', err);
      return res.status(500).json({ error: 'Failed to fetch products' });
    }
    res.json(rows);
  });
});

// POST /api/cart - Add item to cart
app.post('/api/cart', (req, res) => {
  const { productId, quantity = 1 } = req.body;
  
  if (!productId) {
    return res.status(400).json({ error: 'Product ID is required' });
  }

  // Check if product exists
  db.get("SELECT * FROM products WHERE id = ?", [productId], (err, product) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    // Check if item already in cart
    db.get("SELECT * FROM cart WHERE productId = ?", [productId], (err, existingItem) => {
      if (err) {
        return res.status(500).json({ error: 'Database error' });
      }

      if (existingItem) {
        // Update quantity
        const newQuantity = existingItem.quantity + quantity;
        db.run("UPDATE cart SET quantity = ? WHERE productId = ?", [newQuantity, productId], function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to update cart' });
          }
          res.json({ 
            message: 'Cart updated successfully', 
            cartItemId: existingItem.id,
            action: 'updated'
          });
        });
      } else {
        // Add new item
        const cartItemId = uuidv4();
        db.run("INSERT INTO cart (id, productId, quantity) VALUES (?, ?, ?)", 
          [cartItemId, productId, quantity], function(err) {
          if (err) {
            return res.status(500).json({ error: 'Failed to add item to cart' });
          }
          res.json({ 
            message: 'Item added to cart', 
            cartItemId,
            action: 'added'
          });
        });
      }
    });
  });
});

// DELETE /api/cart/:id - Remove item from cart
app.delete('/api/cart/:id', (req, res) => {
  const { id } = req.params;

  db.run("DELETE FROM cart WHERE id = ?", [id], function(err) {
    if (err) {
      return res.status(500).json({ error: 'Failed to remove item' });
    }
    if (this.changes === 0) {
      return res.status(404).json({ error: 'Cart item not found' });
    }
    res.json({ message: 'Item removed from cart' });
  });
});

// GET /api/cart - Get cart with enhanced total calculation
app.get('/api/cart', (req, res) => {
  db.all(`
    SELECT 
      c.id,
      c.productId,
      c.quantity,
      p.name,
      p.price,
      p.original_price,
      p.description,
      p.category,
      (c.quantity * p.price) as itemTotal,
      (c.quantity * COALESCE(p.original_price, p.price)) as originalItemTotal
    FROM cart c
    JOIN products p ON c.productId = p.id
  `, (err, rows) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to fetch cart' });
    }

    // Calculate totals
    const total = rows.reduce((sum, item) => sum + parseFloat(item.itemTotal), 0);
    const originalTotal = rows.reduce((sum, item) => sum + parseFloat(item.originalItemTotal), 0);
    const savings = originalTotal - total;
    
    res.json({
      items: rows,
      total: parseFloat(total.toFixed(2)),
      originalTotal: parseFloat(originalTotal.toFixed(2)),
      savings: parseFloat(savings.toFixed(2)),
      itemCount: rows.reduce((count, item) => count + item.quantity, 0),
      discount: savings > 0 ? parseFloat(((savings / originalTotal) * 100).toFixed(1)) : 0
    });
  });
});

// POST /api/checkout - Enhanced mock checkout
app.post('/api/checkout', (req, res) => {
  const { customerInfo } = req.body;

  if (!customerInfo?.name || !customerInfo?.email) {
    return res.status(400).json({ error: 'Name and email are required' });
  }

  // Get current cart with enhanced data
  db.all(`
    SELECT 
      c.id,
      c.productId,
      c.quantity,
      p.name,
      p.price,
      p.original_price,
      (c.quantity * p.price) as itemTotal
    FROM cart c
    JOIN products p ON c.productId = p.id
  `, (err, cartItems) => {
    if (err) {
      return res.status(500).json({ error: 'Failed to process checkout' });
    }

    if (cartItems.length === 0) {
      return res.status(400).json({ error: 'Cart is empty' });
    }

    const total = cartItems.reduce((sum, item) => sum + parseFloat(item.itemTotal), 0);
    const originalTotal = cartItems.reduce((sum, item) => sum + parseFloat(item.quantity * (item.original_price || item.price)), 0);
    const orderId = `VIBE-${Date.now()}`;

    // Create enhanced receipt
    const receipt = {
      orderId,
      customerInfo,
      items: cartItems,
      total: parseFloat(total.toFixed(2)),
      originalTotal: parseFloat(originalTotal.toFixed(2)),
      savings: parseFloat((originalTotal - total).toFixed(2)),
      timestamp: new Date().toISOString(),
      status: 'confirmed',
      shipping: {
        method: 'Standard Shipping',
        cost: 0, // Free shipping for demo
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
      }
    };

    // Clear cart after successful checkout
    db.run("DELETE FROM cart", (err) => {
      if (err) {
        console.error('Error clearing cart:', err);
      }
    });

    res.json(receipt);
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ 
    status: 'OK', 
    message: 'Vibe Commerce API is running',
    timestamp: new Date().toISOString()
  });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
  console.log(` Vibe Commerce Backend running on port ${PORT}`);
  console.log(` API Health: http://localhost:${PORT}/api/health`);
  console.log(` Products API: http://localhost:${PORT}/api/products`);
});