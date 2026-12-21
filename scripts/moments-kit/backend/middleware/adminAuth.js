// Protects the admin-only API routes (reading enquiries, bookings, approving
// reviews). Before this, anyone on the internet could read every client's
// name, email and WhatsApp number from /api/enquiries.
//
// Send the key in a header:   x-admin-key: <your MM_ADMIN_KEY>
// On your laptop with no MM_ADMIN_KEY in backend/.env, admin routes stay open
// so local testing keeps working.

const crypto = require("crypto");
const { IN_CLOUD } = require("../db/database");

function same(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

module.exports = function requireAdmin(req, res, next) {
  const key = (process.env.MM_ADMIN_KEY || "").trim();
  if (!key) {
    if (!IN_CLOUD) return next();
    return res.status(503).json({ error: "Admin access is not configured" });
  }
  const given = req.get("x-admin-key") || "";
  if (given && same(given, key)) return next();
  return res.status(401).json({ error: "Admin key required" });
};
