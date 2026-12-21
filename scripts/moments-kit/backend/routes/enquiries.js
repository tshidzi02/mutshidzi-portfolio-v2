const express = require("express");
const { body, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");
const { enquiries } = require("../db/database");
const { sendEnquiryConfirmation, sendAdminNotification } = require("../middleware/email");
const requireAdmin = require("../middleware/adminAuth");

const router = express.Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  max: 5,
  validate: { trustProxy: false },
  message: { error: "Too many submissions. Please wait a few minutes and try again." },
});

const validateEnquiry = [
  body("name").trim().notEmpty().withMessage("Name is required").isLength({ max: 100 }),
  body("email").trim().isEmail().withMessage("A valid email address is required").normalizeEmail(),
  body("whatsapp").optional().trim().isLength({ max: 20 }),
  body("eventType").trim().notEmpty().withMessage("Event type is required"),
  body("eventDate").optional().isISO8601().withMessage("Invalid date format"),
  body("packageTier").optional().trim().isLength({ max: 100 }),
  body("packageName").optional().trim().isLength({ max: 100 }),
  body("estimatedTotal").optional().trim().isLength({ max: 50 }),
  body("message").optional().trim().isLength({ max: 2000 }),
  body("customItems").optional().isArray(),
];

// POST /api/enquiries — submit a new enquiry
router.post("/", submitLimiter, validateEnquiry, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ error: "Validation failed", details: errors.array() });
  }

  try {
    const enquiry = await enquiries.create({
      name: req.body.name,
      email: req.body.email,
      whatsapp: req.body.whatsapp || null,
      eventType: req.body.eventType,
      eventDate: req.body.eventDate || null,
      packageTier: req.body.packageTier || null,
      packageName: req.body.packageName || null,
      estimatedTotal: req.body.estimatedTotal || null,
      message: req.body.message || null,
      customItems: req.body.customItems || [],
      source: req.body.source || "website",
    });

    // Send emails (non-blocking — don't fail the request if email fails)
    // Wait for the emails (on Cloud Functions, work after the reply can be cut off),
    // but never fail the enquiry because an email failed.
    const results = await Promise.allSettled([
      sendEnquiryConfirmation(enquiry),
      sendAdminNotification(enquiry),
    ]);
    results.forEach((r, i) => {
      if (r.status === "rejected") console.error(`Email ${i} failed:`, r.reason?.message);
    });

    res.status(201).json({
      success: true,
      message: "Enquiry received! We'll be in touch within 24 hours.",
      id: enquiry.id,
    });
  } catch (err) {
    console.error("Enquiry creation error:", err);
    res.status(500).json({ error: "Something went wrong. Please try again or contact us directly." });
  }
});

// GET /api/enquiries — list all (admin)
router.get("/", requireAdmin, async (req, res) => {
  try {
    const all = await enquiries.getAll();
    res.json({ data: all, count: all.length });
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch enquiries" });
  }
});

// GET /api/enquiries/stats
router.get("/stats", requireAdmin, async (req, res) => {
  try {
    res.json(await enquiries.getStats());
  } catch (err) {
    res.status(500).json({ error: "Failed to fetch stats" });
  }
});

// GET /api/enquiries/:id
router.get("/:id", requireAdmin, async (req, res) => {
  const item = await enquiries.getById(req.params.id);
  if (!item) return res.status(404).json({ error: "Enquiry not found" });
  res.json(item);
});

// PATCH /api/enquiries/:id/status
router.patch("/:id/status", requireAdmin, async (req, res) => {
  const { status } = req.body;
  const valid = ["new", "contacted", "booked", "closed"];
  if (!valid.includes(status)) return res.status(400).json({ error: "Invalid status" });
  const updated = await enquiries.updateStatus(req.params.id, status);
  if (!updated) return res.status(404).json({ error: "Enquiry not found" });
  res.json(updated);
});

// DELETE /api/enquiries/:id
router.delete("/:id", requireAdmin, async (req, res) => {
  const deleted = await enquiries.delete(req.params.id);
  if (!deleted) return res.status(404).json({ error: "Enquiry not found" });
  res.json({ success: true });
});

module.exports = router;
