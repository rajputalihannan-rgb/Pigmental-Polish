
require("dotenv").config({ path: require("path").join(__dirname, ".env") });

const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 5000;

if (!process.env.ADMIN_USERNAME ||
    !process.env.ADMIN_PASSWORD ||
    !process.env.JWT_SECRET) {
    throw new Error("ADMIN_USERNAME, ADMIN_PASSWORD and JWT_SECRET must be set in .env");
}

// =====================================
// FOLDERS AND MIDDLEWARE
// =====================================

const uploadDir = path.join(__dirname, "uploads");

if (!fs.existsSync(uploadDir)) {
    fs.mkdirSync(uploadDir, { recursive: true });
}

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use("/uploads", express.static(uploadDir));
app.use("/backend", (req, res) => res.status(404).send("Not found"));
app.use(express.static(path.join(__dirname, "..")));

// =====================================
// SQLITE DATABASE
// =====================================

const db = new Database(path.join(__dirname, "pigmental_polish.db"));

db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

db.exec(`
    CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        price REAL NOT NULL,
        category TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customerName TEXT NOT NULL,
        email TEXT NOT NULL,
        phone TEXT NOT NULL,
        address TEXT NOT NULL,
        items TEXT NOT NULL,
        total REAL NOT NULL,
        paymentMethod TEXT NOT NULL,
        requirements TEXT DEFAULT '',
        status TEXT DEFAULT 'Pending',
        createdAt TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS reviews (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        rating INTEGER NOT NULL,
        message TEXT NOT NULL,
        createdAt TEXT NOT NULL
    );
`);

// =====================================
// INITIAL PRODUCTS
// =====================================

const initialProducts = [
    [1, "Background Removal", 500, "Service"],
    [2, "Photo Enhancement", 800, "Service"],
    [3, "Product Retouching", 1000, "Service"],
    [4, "Social Media Graphics", 1200, "Service"],
    [5, "Product Photography Kit", 2500, "Product"],
    [6, "Mini LED Photo Light", 1800, "Product"]
];

const insertProduct = db.prepare(`
    INSERT OR IGNORE INTO products (id, name, price, category)
    VALUES (?, ?, ?, ?)
`);

const insertProducts = db.transaction(() => {
    initialProducts.forEach(product => insertProduct.run(...product));
});

insertProducts();

// =====================================
// ADMIN LOGIN AND JWT AUTHENTICATION
// =====================================

const ADMIN_USERNAME = process.env.ADMIN_USERNAME;
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(
    process.env.ADMIN_PASSWORD,
    12
);

app.post("/api/admin/login", async (req, res) => {
    try {
        const { username, password } = req.body;

        if (
            typeof username !== "string" ||
            typeof password !== "string" ||
            username !== ADMIN_USERNAME
        ) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const passwordMatches = await bcrypt.compare(
            password,
            ADMIN_PASSWORD_HASH
        );

        if (!passwordMatches) {
            return res.status(401).json({
                message: "Invalid username or password"
            });
        }

        const token = jwt.sign(
            {
                username: ADMIN_USERNAME,
                role: "admin"
            },
            process.env.JWT_SECRET,
            { expiresIn: "2h" }
        );

        res.json({
            message: "Login successful",
            token,
            username: ADMIN_USERNAME
        });

    } catch (error) {
        console.error("Admin login error:", error.message);
        res.status(500).json({ message: "Login failed" });
    }
});

function adminAuth(req, res, next) {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            message: "Please login to access the admin dashboard"
        });
    }

    const token = authHeader.split(" ")[1];

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        if (decoded.role !== "admin") {
            return res.status(403).json({
                message: "Admin access denied"
            });
        }

        req.admin = decoded;
        next();

    } catch (error) {
        return res.status(401).json({
            message: "Session expired. Please login again."
        });
    }
}

// =====================================
// HOME AND HEALTH
// =====================================

app.get("/", (req, res) => {
    res.send("Pigmental Polish Backend is Running!");
});

app.get("/api/health", (req, res) => {
    res.json({
        status: "success",
        message: "Backend and SQLite database are working"
    });
});

// =====================================
// PRODUCTS
// =====================================

app.get("/api/products", (req, res) => {
    const products = db.prepare(
        "SELECT * FROM products ORDER BY id"
    ).all();

    res.json(products);
});

app.get("/api/products/:id", (req, res) => {
    const product = db.prepare(
        "SELECT * FROM products WHERE id = ?"
    ).get(Number(req.params.id));

    if (!product) {
        return res.status(404).json({ message: "Product not found" });
    }

    res.json(product);
});

app.post("/api/products", adminAuth, (req, res) => {
    const { name, price, category } = req.body;

    if (
        typeof name !== "string" ||
        !name.trim() ||
        !Number.isFinite(Number(price)) ||
        Number(price) <= 0 ||
        typeof category !== "string" ||
        !category.trim()
    ) {
        return res.status(400).json({
            message: "Valid product details are required"
        });
    }

    const result = db.prepare(`
        INSERT INTO products (name, price, category)
        VALUES (?, ?, ?)
    `).run(name.trim(), Number(price), category.trim());

    const product = db.prepare(
        "SELECT * FROM products WHERE id = ?"
    ).get(result.lastInsertRowid);

    res.status(201).json({
        message: "Product added successfully",
        product
    });
});

// =====================================
// CART
// =====================================

app.post("/api/cart", (req, res) => {
    const { productId, quantity } = req.body;

    if (
        !Number.isInteger(Number(productId)) ||
        !Number.isInteger(Number(quantity)) ||
        Number(quantity) < 1 ||
        Number(quantity) > 100
    ) {
        return res.status(400).json({ message: "Invalid cart item" });
    }

    const product = db.prepare(
        "SELECT * FROM products WHERE id = ?"
    ).get(Number(productId));

    if (!product) {
        return res.status(404).json({ message: "Product not found" });
    }

    res.json({
        message: "Cart item validated successfully",
        item: { ...product, quantity: Number(quantity) }
    });
});

// =====================================
// CUSTOMER ORDERS
// =====================================

app.post("/api/orders", (req, res) => {
    const {
        customerName, email, phone, address,
        items, paymentMethod, requirements
    } = req.body;

    if (
        typeof customerName !== "string" ||
        !customerName.trim() ||
        typeof email !== "string" ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
        typeof phone !== "string" ||
        !phone.trim() ||
        typeof address !== "string" ||
        !address.trim() ||
        !Array.isArray(items) ||
        items.length === 0 ||
        items.length > 50
    ) {
        return res.status(400).json({
            message: "Please provide complete and valid order details"
        });
    }

    const orderItems = [];

    for (const item of items) {
        const id = Number(item.id);
        const quantity = Number(item.quantity);

        if (
            !Number.isInteger(id) ||
            !Number.isInteger(quantity) ||
            quantity < 1 ||
            quantity > 100
        ) {
            return res.status(400).json({
                message: "Invalid product or quantity"
            });
        }

        const product = db.prepare(
            "SELECT * FROM products WHERE id = ?"
        ).get(id);

        if (!product) {
            return res.status(400).json({
                message: "An order item does not exist"
            });
        }

        orderItems.push({
            id: product.id,
            name: product.name,
            price: product.price,
            quantity
        });
    }

    const total = orderItems.reduce(
        (sum, item) => sum + item.price * item.quantity,
        0
    );

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO orders (
            customerName, email, phone, address, items,
            total, paymentMethod, requirements, status, createdAt
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
        customerName.trim(),
        email.trim(),
        phone.trim(),
        address.trim(),
        JSON.stringify(orderItems),
        total,
        typeof paymentMethod === "string" ? paymentMethod : "COD",
        typeof requirements === "string" ? requirements : "",
        "Pending",
        createdAt
    );

    res.status(201).json({
        message: "Order placed successfully",
        order: {
            id: result.lastInsertRowid,
            customerName: customerName.trim(),
            items: orderItems,
            total,
            status: "Pending",
            createdAt
        }
    });
});

// =====================================
// ADMIN: GET ALL ORDERS
// =====================================

app.get("/api/orders", adminAuth, (req, res) => {
    const orders = db.prepare(`
        SELECT * FROM orders ORDER BY id DESC
    `).all();

    res.json(orders.map(order => ({
        ...order,
        items: JSON.parse(order.items)
    })));
});

// =====================================
// CUSTOMER: TRACK ORDER
// =====================================

app.post("/api/orders/track", (req, res) => {
    const { orderId, email } = req.body;

    if (!orderId || typeof email !== "string") {
        return res.status(400).json({
            message: "Order ID and email are required"
        });
    }

    const order = db.prepare(`
        SELECT id, customerName, items, total, status, createdAt
        FROM orders
        WHERE id = ? AND LOWER(email) = LOWER(?)
    `).get(Number(orderId), email.trim());

    if (!order) {
        return res.status(404).json({
            message: "Order not found. Check your Order ID and email."
        });
    }

    res.json({
        ...order,
        items: JSON.parse(order.items)
    });
});

// =====================================
// ADMIN: UPDATE ORDER STATUS
// =====================================

app.patch("/api/orders/:id", adminAuth, (req, res) => {
    const allowedStatuses = [
        "Pending",
        "Processing",
        "Shipped",
        "Delivered",
        "Completed",
        "Cancelled"
    ];

    const status = req.body.status;

    if (!allowedStatuses.includes(status)) {
        return res.status(400).json({ message: "Invalid order status" });
    }

    const result = db.prepare(`
        UPDATE orders SET status = ? WHERE id = ?
    `).run(status, Number(req.params.id));

    if (result.changes === 0) {
        return res.status(404).json({ message: "Order not found" });
    }

    res.json({
        message: "Order status updated successfully",
        status
    });
});

// =====================================
// CUSTOMER REVIEWS
// =====================================

app.get("/api/reviews", (req, res) => {
    const reviews = db.prepare(`
        SELECT id, name, rating, message, createdAt
        FROM reviews ORDER BY id DESC
    `).all();

    res.json(reviews);
});

app.post("/api/reviews", (req, res) => {
    const { name, rating, message } = req.body;

    if (
        typeof name !== "string" ||
        !name.trim() ||
        name.length > 80 ||
        !Number.isInteger(Number(rating)) ||
        Number(rating) < 1 ||
        Number(rating) > 5 ||
        typeof message !== "string" ||
        !message.trim() ||
        message.length > 1000
    ) {
        return res.status(400).json({
            message: "Please provide valid review details"
        });
    }

    const createdAt = new Date().toISOString();

    const result = db.prepare(`
        INSERT INTO reviews (name, rating, message, createdAt)
        VALUES (?, ?, ?, ?)
    `).run(name.trim(), Number(rating), message.trim(), createdAt);

    res.status(201).json({
        message: "Review submitted successfully",
        review: {
            id: result.lastInsertRowid,
            name: name.trim(),
            rating: Number(rating),
            message: message.trim(),
            createdAt
        }
    });
});

// =====================================
// ADMIN DASHBOARD STATISTICS
// =====================================

app.get("/api/admin/stats", adminAuth, (req, res) => {
    const totalOrders = db.prepare(
        "SELECT COUNT(*) AS total FROM orders"
    ).get().total;

    const totalCustomers = db.prepare(
        "SELECT COUNT(DISTINCT email) AS total FROM orders"
    ).get().total;

    const totalRevenue = db.prepare(`
        SELECT COALESCE(SUM(total), 0) AS total
        FROM orders WHERE status != 'Cancelled'
    `).get().total;

    const pendingOrders = db.prepare(`
        SELECT COUNT(*) AS total FROM orders WHERE status = 'Pending'
    `).get().total;

    const totalReviews = db.prepare(
        "SELECT COUNT(*) AS total FROM reviews"
    ).get().total;

    res.json({
        totalOrders,
        totalCustomers,
        totalRevenue,
        pendingOrders,
        totalReviews
    });
});

// =====================================
// IMAGE UPLOAD
// =====================================

const storage = multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),

    filename: (req, file, cb) => {
        const extension = path.extname(file.originalname).toLowerCase();
        cb(null, Date.now() + "-" + Math.round(Math.random() * 1e9) + extension);
    }
});

const upload = multer({
    storage,
    limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (req, file, cb) => {
        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

        if (!allowedTypes.includes(file.mimetype)) {
            return cb(new Error("Only JPG, PNG and WEBP images are allowed"));
        }

        cb(null, true);
    }
});

app.post("/api/upload", upload.single("image"), (req, res) => {
    if (!req.file) {
        return res.status(400).json({ message: "Please select an image" });
    }

    res.status(201).json({
        message: "Image uploaded successfully",
        filename: req.file.filename,
        imageUrl: "/uploads/" + req.file.filename
    });
});

// =====================================
// ERROR HANDLING
// =====================================

app.use((err, req, res, next) => {
    console.error(err.message);

    res.status(
        err instanceof multer.MulterError ? 400 : 500
    ).json({
        message: err.message || "Something went wrong"
    });
});

// =====================================
// START SERVER
// =====================================

app.listen(PORT, () => {
    console.log("----------------------------------");
    console.log("PIGMENTAL POLISH BACKEND RUNNING");
    console.log("----------------------------------");
    console.log("Server: http://localhost:" + PORT);
    console.log("Database: " + path.join(__dirname, "pigmental_polish.db"));
    console.log("Admin Login: /api/admin/login");
    console.log("Products API: /api/products");
    console.log("Orders API: /api/orders");
    console.log("Reviews API: /api/reviews");
    console.log("----------------------------------");
});

