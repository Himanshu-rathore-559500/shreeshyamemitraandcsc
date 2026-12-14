require("dotenv").config({ override: true });

const express = require("express");
const session = require("express-session");
const path = require("path");
const fs = require("fs");
const helmet = require("helmet");
const { rateLimit } = require("express-rate-limit");
const nodemailer = require("nodemailer");
const db = require("./database");

const app = express();
const PORT = process.env.PORT || 3000;
const publicDir = path.join(__dirname, "public");
const ADMIN_WHATSAPP_NUMBER = String(process.env.ADMIN_WHATSAPP_NUMBER || "919468578488").replace(/\D/g, "") || "919468578488";
const WHATSAPP_WEBHOOK_URL = String(process.env.WHATSAPP_WEBHOOK_URL || "").trim();

function createGmailTransporter(emailUser, emailPass) {
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    auth: {
      user: emailUser,
      pass: emailPass
    }
  });
}

function buildAppointmentLeadMessage(booking, bookingId = "") {
  return [
    "🔔 *नई अपॉइंटमेंट लीड (Shree Shyam E-Mitra)*",
    bookingId ? `• बुकिंग ID: #${bookingId}` : "",
    `• नाम: ${booking.name}`,
    `• मोबाइल: ${booking.mobile}`,
    `• सेवा: ${booking.service}`,
    `• तारीख: ${booking.date}`,
    `• समय: ${booking.time}`,
    booking.message ? `• अतिरिक्त जानकारी: ${booking.message}` : ""
  ].filter(Boolean).join("\n");
}

async function sendInstantWhatsAppLead(booking, bookingId = "") {
  const leadText = buildAppointmentLeadMessage(booking, bookingId);
  const waDirectUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(leadText)}`;

  if (!WHATSAPP_WEBHOOK_URL) {
    return { sent: false, reason: "WHATSAPP_WEBHOOK_URL not configured", waDirectUrl };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000);

    const response = await fetch(WHATSAPP_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to: ADMIN_WHATSAPP_NUMBER,
        bookingId,
        booking,
        message: leadText,
        waUrl: waDirectUrl
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);
    return { sent: response.ok, status: response.status, waDirectUrl };
  } catch (err) {
    console.error("Instant WhatsApp webhook error:", err);
    return { sent: false, reason: "Webhook request failed", waDirectUrl };
  }
}

async function sendEmailViaResend({ to, subject, text, html, fromOverride }) {
  const resendApiKey = String(process.env.RESEND_API_KEY || "").trim();
  if (!resendApiKey) {
    return { attempted: false, sent: false, reason: "RESEND_API_KEY not configured" };
  }

  const fromAddress = String(
    fromOverride ||
    process.env.EMAIL_FROM ||
    process.env.RESEND_FROM ||
    "Shree Shyam E-Mitra <onboarding@resend.dev>"
  ).trim();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendApiKey}`
      },
      body: JSON.stringify({
        from: fromAddress,
        to: Array.isArray(to) ? to : [to],
        subject,
        text,
        html
      }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      const errBody = await response.text().catch(() => "");
      console.error("Resend API error:", response.status, errBody);
      return { attempted: true, sent: false, reason: `Resend HTTP ${response.status}` };
    }

    return { attempted: true, sent: true };
  } catch (err) {
    console.error("Resend request failed:", err);
    return { attempted: true, sent: false, reason: "Resend request error" };
  }
}

async function sendBookingEmailNotification(booking, bookingId = "") {
  const emailUser = String(process.env.EMAIL_USER || process.env.GMAIL_USER || "").trim();
  const emailPass = String(process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD || "").trim();
  const targetEmail = String(
    process.env.BOOKING_NOTIFY_EMAIL || emailUser || "himanshurathore5595@gmail.com"
  ).trim();

  const subject = `नई अपॉइंटमेंट रिक्वेस्ट${bookingId ? ` #${bookingId}` : ""} - ${booking.name} (${booking.service})`;
  const text = [
    "नई अपॉइंटमेंट रिक्वेस्ट (Shree Shyam E-Mitra & CSC Jan Seva Kendra):",
    bookingId ? `बुकिंग ID: #${bookingId}` : "",
    `ग्राहक का नाम: ${booking.name}`,
    `मोबाइल नंबर: ${booking.mobile}`,
    `सेवा: ${booking.service}`,
    `अपॉइंटमेंट तारीख: ${booking.date}`,
    `अपॉइंटमेंट समय: ${booking.time}`,
    booking.message ? `अतिरिक्त जानकारी: ${booking.message}` : ""
  ].filter(Boolean).join("\n");

  const html = `
    <h3>नई अपॉइंटमेंट रिक्वेस्ट (Shree Shyam E-Mitra)</h3>
    ${bookingId ? `<p><b>बुकिंग ID:</b> #${bookingId}</p>` : ""}
    <p><b>ग्राहक का नाम:</b> ${booking.name}</p>
    <p><b>मोबाइल नंबर:</b> ${booking.mobile}</p>
    <p><b>सेवा:</b> ${booking.service}</p>
    <p><b>अपॉइंटमेंट तारीख:</b> ${booking.date}</p>
    <p><b>अपॉइंटमेंट समय:</b> ${booking.time}</p>
    ${booking.message ? `<p><b>अतिरिक्त जानकारी:</b> ${booking.message}</p>` : ""}
  `;

  // 1. Try Resend HTTP API first if configured (reliable on cloud hosts where SMTP ports time out)
  const resendResult = await sendEmailViaResend({
    to: targetEmail,
    subject,
    text,
    html
  });
  if (resendResult.sent) {
    return { sent: true, provider: "resend" };
  }

  // 2. Fallback to Nodemailer Gmail SMTP if credentials are set
  if (!emailUser || !emailPass) {
    return { sent: false, reason: "EMAIL_USER or EMAIL_PASS not configured" };
  }

  try {
    const transporter = createGmailTransporter(emailUser, emailPass);

    await transporter.sendMail({
      from: `"Shree Shyam E-Mitra" <${emailUser}>`,
      to: targetEmail,
      subject,
      text,
      html
    });

    return { sent: true, provider: "gmail-smtp" };
  } catch (err) {
    console.error("Booking email notification error:", err);
    return { sent: false, reason: "Email send failed" };
  }
}

// Render / reverse proxy support for session cookies
app.set("trust proxy", 1);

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
    secure: "auto",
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

// Serve static website files from public folder
app.use(express.static(publicDir));

// Helper to safely send HTML pages from public directory
function sendPublicPage(req, res, fileName) {
  const filePath = path.join(publicDir, fileName);

  if (!fs.existsSync(filePath)) {
    return res.status(404).send(`File not found in public folder: ${fileName}`);
  }

  return res.sendFile(filePath, (err) => {
    if (err) {
      console.error(`Error sending ${fileName}:`, err);
      if (!res.headersSent) {
        res.status(err.statusCode || 500).send(`Could not load ${fileName}.`);
      }
    }
  });
}

function requireAdmin(req, res, next) {
  if (req.session && req.session.isAdmin) {
    return next();
  }
  return res.status(401).json({
    success: false,
    message: "Please login as admin."
  });
}

// Page routes
app.get(["/", "/index", "/index.html"], (req, res) => {
  sendPublicPage(req, res, "index.html");
});

app.get(["/services", "/services.html"], (req, res) => {
  sendPublicPage(req, res, "services.html");
});

app.get(["/portals", "/portals.html"], (req, res) => {
  sendPublicPage(req, res, "portals.html");
});

app.get(["/about", "/about.html"], (req, res) => {
  sendPublicPage(req, res, "about.html");
});

app.get(["/contact", "/contact.html"], (req, res) => {
  sendPublicPage(req, res, "contact.html");
});

app.get(["/admin", "/admin.html"], (req, res) => {
  sendPublicPage(req, res, "admin.html");
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Website server is running." });
});

// Customer support email API
app.post("/api/send-email", async (req, res) => {
  try {
    const { to, name, mobile, service, message } = req.body || {};
    const emailUser = String(process.env.EMAIL_USER || process.env.GMAIL_USER || "").trim();
    const emailPass = String(process.env.EMAIL_PASS || process.env.GMAIL_APP_PASSWORD || "").trim();
    const targetEmail = String(to || process.env.BOOKING_NOTIFY_EMAIL || emailUser || "himanshurathore5595@gmail.com").trim();

    const cleanName = String(name || "").trim().slice(0, 100) || "ग्राहक";
    const cleanMobile = String(mobile || "").trim().slice(0, 20) || "-";
    const cleanService = String(service || "").trim().slice(0, 150) || "Shree Shyam E-Mitra";
    const cleanMessage = String(message || "").trim().slice(0, 2000) || "Customer Support से संपर्क अनुरोध";

    const subject = `Customer Support - ${cleanName} (${cleanService})`;
    const text = [
      "नई सहायता / ईमेल रिक्वेस्ट (Shree Shyam E-Mitra & CSC Jan Seva Kendra):",
      `नाम: ${cleanName}`,
      `मोबाइल: ${cleanMobile}`,
      `सेवा: ${cleanService}`,
      `संदेश: ${cleanMessage}`
    ].join("\n");

    const html = `
      <h3>नई सहायता / ईमेल रिक्वेस्ट (Shree Shyam E-Mitra)</h3>
      <p><b>नाम:</b> ${cleanName}</p>
      <p><b>मोबाइल:</b> ${cleanMobile}</p>
      <p><b>सेवा:</b> ${cleanService}</p>
      <p><b>संदेश:</b> ${cleanMessage}</p>
    `;

    const resendResult = await sendEmailViaResend({
      to: targetEmail,
      subject,
      text,
      html
    });
    if (resendResult.sent) {
      return res.json({
        success: true,
        message: "ईमेल सफलतापूर्वक भेज दिया गया है।"
      });
    }

    if (!emailUser || !emailPass) {
      return res.status(503).json({
        success: false,
        message: "EMAIL_USER या EMAIL_PASS सेट नहीं है—Gmail / मेल ऐप खोला जा रहा है..."
      });
    }

    const transporter = createGmailTransporter(emailUser, emailPass);

    await transporter.sendMail({
      from: `"Shree Shyam E-Mitra" <${emailUser}>`,
      to: targetEmail,
      subject,
      text,
      html
    });

    return res.json({
      success: true,
      message: "ईमेल सफलतापूर्वक भेज दिया गया है।"
    });
  } catch (err) {
    console.error("Error in /api/send-email:", err);
    return res.status(500).json({
      success: false,
      message: "ईमेल भेजने में समस्या आई है—Gmail / मेल ऐप खोला जा रहा है..."
    });
  }
});

// Create appointment booking (saved for Admin Panel + instant WhatsApp lead + non-blocking email)
app.post("/api/bookings", async (req, res) => {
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
    const cleanMessage = String(message || "").trim().slice(0, 1000);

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
      cleanMessage
    );

    const bookingId = result.lastInsertRowid;
    const bookingPayload = {
      name: cleanName,
      mobile: cleanMobile,
      service: cleanService,
      date: String(date),
      time: String(time),
      message: cleanMessage
    };

    const leadText = buildAppointmentLeadMessage(bookingPayload, bookingId);
    const waDirectUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(leadText)}`;

    // Notifications run in background so booking submission never hangs on slow SMTP/webhook
    void Promise.allSettled([
      sendInstantWhatsAppLead(bookingPayload, bookingId),
      sendBookingEmailNotification(bookingPayload, bookingId)
    ]);

    res.status(201).json({
      success: true,
      message: "Your appointment request has been submitted.",
      bookingId,
      whatsappLeadSent: false,
      whatsappUrl: waDirectUrl,
      emailSent: false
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
    req.session.save((saveErr) => {
      if (saveErr) {
        return res.status(500).json({
          success: false,
          message: "Could not save admin session."
        });
      }
      res.json({
        success: true,
        message: "Login successful."
      });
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
