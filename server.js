const crypto = require("crypto");
const express = require("express");
const fs = require("fs");
const os = require("os");
const path = require("path");
const nodemailer = require("nodemailer");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = fs.existsSync(path.join(__dirname, "index.html")) ? __dirname : process.cwd();
const DATA_DIR = path.join(ROOT_DIR, "data");
const PACKAGES_FILE = path.join(DATA_DIR, "packages.json");

function resolveEnquiriesFile() {
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join(os.tmpdir(), "voyages-venir-enquiries.json");
  }
  try {
    fs.accessSync(DATA_DIR, fs.constants.W_OK);
    return path.join(DATA_DIR, "enquiries.json");
  } catch {
    return path.join(os.tmpdir(), "voyages-venir-enquiries.json");
  }
}

const ENQUIRIES_FILE = resolveEnquiriesFile();

app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));

// Block direct HTTP access to server/config/private lead files
const BLOCKED_PREFIXES = ["/server.js", "/package.json", "/package-lock.json", "/vercel.json", "/.env", "/.git", "/data/enquiries.json"];
app.use((req, res, next) => {
  const reqPath = (req.path || "").toLowerCase();
  if (BLOCKED_PREFIXES.some((prefix) => reqPath === prefix || reqPath.startsWith(prefix + "/"))) {
    return res.status(404).sendFile(path.join(ROOT_DIR, "404.html"));
  }
  return next();
});

function ensureEnquiriesFile() {
  const dir = path.dirname(ENQUIRIES_FILE);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  if (!fs.existsSync(ENQUIRIES_FILE)) {
    fs.writeFileSync(ENQUIRIES_FILE, "[]", "utf8");
  }
}

function readEnquiries() {
  ensureEnquiriesFile();
  try {
    const raw = fs.readFileSync(ENQUIRIES_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeEnquiries(list) {
  ensureEnquiriesFile();
  const tmpFile = ENQUIRIES_FILE + ".tmp";
  fs.writeFileSync(tmpFile, JSON.stringify(list, null, 2), "utf8");
  fs.renameSync(tmpFile, ENQUIRIES_FILE);
}

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || "").trim());
}

function isValidPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "");
  return digits.length >= 10 && digits.length <= 15;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function verifyAdminToken(req, res, next) {
  const configuredToken = process.env.ADMIN_TOKEN;
  if (!configuredToken) {
    return res.status(503).json({
      error: "Admin access is not configured. Set ADMIN_TOKEN in environment variables to enable enquiry management.",
    });
  }

  const authHeader = req.get("authorization") || "";
  const provided = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7).trim()
    : (req.get("x-admin-token") || "").trim();

  const a = Buffer.from(provided);
  const b = Buffer.from(configuredToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: "Unauthorized. Invalid admin token." });
  }
  return next();
}

function createTransporter() {
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === "true",
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }

  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) {
    return nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });
  }

  return null;
}

async function sendEnquiryNotification(record) {
  const transporter = createTransporter();
  if (!transporter) {
    return false;
  }

  const fromAddress = process.env.SMTP_USER || process.env.GMAIL_USER;
  const toAddress = process.env.ENQUIRY_TO_EMAIL || "info.voyagesvenir@gmail.com";

  const detailRows = Object.entries(record.details || {})
    .map(
      ([k, v]) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">${escapeHtml(k)}</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(v)}</td></tr>`
    )
    .join("");

  await transporter.sendMail({
    from: `"Voyages Venir Travel Website" <${fromAddress}>`,
    to: toAddress,
    replyTo: record.email,
    subject: `[${record.id}] New ${record.service} Enquiry from ${record.name}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:640px;margin:0 auto;color:#162438;">
        <h2 style="color:#0b1f3a;border-bottom:2px solid #c99a3b;padding-bottom:8px;">New Travel Enquiry (${escapeHtml(record.id)})</h2>
        <table style="width:100%;border-collapse:collapse;">
          <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">Service</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(record.service)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">Name</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(record.name)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">Email</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(record.email)}</td></tr>
          <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">Phone</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(record.phone)}</td></tr>
          ${detailRows}
          <tr><td style="padding:8px;border-bottom:1px solid #e5e7eb;font-weight:600;">Message</td><td style="padding:8px;border-bottom:1px solid #e5e7eb;">${escapeHtml(record.message || "N/A").replace(/\n/g, "<br>")}</td></tr>
        </table>
      </div>
    `,
  });

  return true;
}

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, service: "Voyages Venir Travel" });
});

app.get("/api/packages", (_req, res) => {
  try {
    const raw = fs.readFileSync(PACKAGES_FILE, "utf8");
    res.type("application/json").send(raw);
  } catch {
    res.status(500).json({ error: "Could not load packages." });
  }
});

app.post("/api/enquiries", async (req, res) => {
  const { service, name, email, phone, message, sourcePage, details } = req.body || {};

  if (!name || !String(name).trim()) {
    return res.status(400).json({ error: "Full name is required." });
  }
  if (!isValidEmail(email)) {
    return res.status(400).json({ error: "A valid email address is required." });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ error: "A valid 10–15 digit phone number is required." });
  }

  const sanitizedDetails = {};
  if (details && typeof details === "object") {
    for (const [k, v] of Object.entries(details)) {
      if (v !== undefined && v !== null && String(v).trim()) {
        sanitizedDetails[String(k).slice(0, 60)] = String(v).trim().slice(0, 500);
      }
    }
  }

  const dateTag = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  const record = {
    id: `VVT-${dateTag}-${suffix}`,
    createdAt: new Date().toISOString(),
    status: "new",
    service: String(service || "General Enquiry").trim().slice(0, 80),
    name: String(name).trim().slice(0, 120),
    email: String(email).trim().slice(0, 160),
    phone: String(phone).trim().slice(0, 30),
    message: String(message || "").trim().slice(0, 2000),
    sourcePage: String(sourcePage || "/").slice(0, 120),
    details: sanitizedDetails,
  };

  try {
    const list = readEnquiries();
    list.unshift(record);
    writeEnquiries(list);
  } catch (err) {
    console.error("Failed to save enquiry:", err);
    return res.status(500).json({ error: "Could not save enquiry. Please contact us via WhatsApp or email." });
  }

  let emailSent = false;
  try {
    emailSent = await sendEnquiryNotification(record);
  } catch (err) {
    console.error("Enquiry email notification failed:", err);
  }

  return res.status(201).json({
    ok: true,
    id: record.id,
    emailSent,
    message: "Enquiry received successfully.",
  });
});

app.get("/api/enquiries", verifyAdminToken, (_req, res) => {
  const list = readEnquiries();
  res.json({ ok: true, enquiries: list });
});

app.patch("/api/enquiries/:id", verifyAdminToken, (req, res) => {
  const allowedStatuses = ["new", "contacted", "quoted", "closed"];
  const nextStatus = String((req.body && req.body.status) || "").toLowerCase();
  if (!allowedStatuses.includes(nextStatus)) {
    return res.status(400).json({ error: "Invalid status value." });
  }

  const list = readEnquiries();
  const idx = list.findIndex((item) => item.id === req.params.id);
  if (idx === -1) {
    return res.status(404).json({ error: "Enquiry not found." });
  }

  list[idx].status = nextStatus;
  list[idx].updatedAt = new Date().toISOString();
  writeEnquiries(list);
  return res.json({ ok: true, enquiry: list[idx] });
});

app.use(express.static(ROOT_DIR, { extensions: ["html"] }));

app.use((_req, res) => {
  res.status(404).sendFile(path.join(ROOT_DIR, "404.html"));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`Voyages Venir Travel server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
