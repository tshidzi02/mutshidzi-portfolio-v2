// The Express app on its own, so it can run in two places:
//   - on your laptop:      node server.js   (npm run dev)
//   - on Firebase:         functions/index.js wraps it as a Cloud Function
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");

const { init } = require("./db/database");
const enquiriesRouter = require("./routes/enquiries");
const bookingsRouter = require("./routes/bookings");
const testimonialsRouter = require("./routes/testimonials");
const packagesRouter = require("./routes/packages");

const app = express();

// Firebase Hosting / Google's load balancer sits in front of the app, so the
// visitor's real IP is in X-Forwarded-For. The rate limits need it.
app.set("trust proxy", true);

// ─── Middleware ───────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(morgan(process.env.K_SERVICE ? "tiny" : "dev"));
const allowed = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",").map(s => s.trim()).filter(Boolean);
app.use(cors({
  origin: (origin, cb) => cb(null, !origin || allowed.includes(origin)),
  methods: ["GET", "POST", "PATCH", "DELETE"],
  credentials: true,
}));
app.use(express.json({ limit: "10kb" }));

// ─── Init DB ─────────────────────────────────────────────────────
init();

// ─── Routes ──────────────────────────────────────────────────────
app.use("/api/enquiries", enquiriesRouter);
app.use("/api/bookings", bookingsRouter);
app.use("/api/testimonials", testimonialsRouter);
app.use("/api/packages", packagesRouter);

// Health check
app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString(), service: "Moments & Milestones API" });
});

// 404
app.use((req, res) => {
  res.status(404).json({ error: `Route ${req.method} ${req.path} not found` });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

module.exports = app;
