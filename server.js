require("dotenv").config({ override: true });

const express = require("express");
const session = require("express-session");
const path = require("path");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;

// Basic security
app.use(helmet({
  contentSecurityPolicy: false
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Session setup
app.use(session({
  secret: process.env.SESSION_SECRET || "Rajasthan_sso_portel",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
    maxAge: 1000 * 60 * 60 * 8
  }
}));

// Limit repeated login attempts
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false
});

// Serve website files from public folder
app.use(express.static(path.join(__dirname, "public")));

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  return res.status(401).json({
    success: false,
    message: "Please login as admin."
  });
}

// Health check
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Website server is running." });
});

// Create appointment booking
app.post("/api/bookings", (req, res) => {
  try {
    const { name, mobile, service, date, time, message } = req.body;

    if (!name || !mobile || !service || !date || !time) {
      return res.status(400).json({
        success: false,
        message: "Please fill all required fields."
      });
    }

    const cleanName = String(name).trim();
    const cleanMobile = String(mobile).replace(/\D/g, "");
    const cleanService = String(service).trim();

    if (cleanName.length < 2 || cleanName.length > 100) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid name."
      });
    }

    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit Indian mobile number."
      });
    }

    if (cleanService.length > 150) {
      return res.status(400).json({
        success: false,
        message: "Invalid service name."
      });
    }

    const insert = db.prepare(`
      INSERT INTO bookings
      (name, mobile, service, date, time, message)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const result = insert.run(
      cleanName,
      cleanMobile,
      cleanService,
      String(date),
      String(time),
      String(message || "").trim().slice(0, 1000)
    );

    res.status(201).json({
      success: true,
      message: "Your appointment request has been submitted.",
      bookingId: result.lastInsertRowid
    });

  } catch (error) {
    console.error("Booking error:", error);
    res.status(500).json({
      success: false,
      message: "Could not save booking. Please try again."
    });
  }
});

// Admin login
app.post("/api/admin/login", loginLimiter, (req, res) => {
  const validUsername = (process.env.ADMIN_USERNAME || "TestAdmin729").trim();
  const validPassword = (process.env.ADMIN_PASSWORD || "Demo@729#Test").trim();

  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password.trim() : "";

  if (username !== validUsername || password !== validPassword) {
    return res.status(401).json({
      success: false,
      message: "Incorrect username or password."
    });
  }

  req.session.regenerate((err) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: "Could not start admin session."
      });
    }

    req.session.isAdmin = true;
    res.json({
      success: true,
      message: "Login successful."
    });
  });
});

// Check admin session
app.get("/api/admin/me", requireAdmin, (req, res) => {
  res.json({ success: true, loggedIn: true });
});

// Get all bookings
app.get("/api/admin/bookings", requireAdmin, (req, res) => {
  try {
    const bookings = db.prepare(`
      SELECT * FROM bookings
      ORDER BY id DESC
    `).all();

    res.json({ success: true, bookings });
  } catch (error) {
    console.error("Fetch bookings error:", error);
    res.status(500).json({
      success: false,
      message: "Could not load bookings."
    });
  }
});

// Update booking status
app.patch("/api/admin/bookings/:id/status", requireAdmin, (req, res) => {
  const bookingId = Number(req.params.id);
  const { status } = req.body;

  const allowedStatuses = ["Pending", "Confirmed", "Completed", "Cancelled"];

  if (!Number.isInteger(bookingId) || bookingId < 1) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking ID."
    });
  }

  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({
      success: false,
      message: "Invalid booking status."
    });
  }

  const result = db.prepare(`
    UPDATE bookings SET status = ? WHERE id = ?
  `).run(status, bookingId);

  if (result.changes === 0) {
    return res.status(404).json({
      success: false,
      message: "Booking not found."
    });
  }

  res.json({ success: true, message: "Booking status updated." });
});

// Admin logout
app.post("/api/admin/logout", requireAdmin, (req, res) => {
  req.session.destroy((err) => {
    if (err) {
      return res.status(500).json({
        success: false,
        message: "Logout failed."
      });
    }
    res.clearCookie("connect.sid");
    res.json({ success: true, message: "Logged out." });
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Website is running at http://localhost:${PORT}`);
});
