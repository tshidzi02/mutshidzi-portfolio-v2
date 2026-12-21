const express = require("express");
const { body, validationResult } = require("express-validator");
const { bookings } = require("../db/database");
const { sendBookingConfirmation } = require("../middleware/email");
const requireAdmin = require("../middleware/adminAuth");

const router = express.Router();

const validateBooking = [
  body("clientName").trim().notEmpty().withMessage("Client name required"),
  body("clientEmail").trim().isEmail().withMessage("Valid email required").normalizeEmail(),
  body("clientPhone").optional().trim(),
  body("service").trim().notEmpty().withMessage("Service required"),
  body("packageName").trim().notEmpty().withMessage("Package name required"),
  body("packageTier").trim().notEmpty().withMessage("Package tier required"),
  body("eventDate").notEmpty().isISO8601().withMessage("Valid event date required"),
  body("venue").optional().trim().isLength({ max: 200 }),
  body("total").trim().notEmpty().withMessage("Total amount required"),
  body("notes").optional().trim().isLength({ max: 2000 }),
];

// POST /api/bookings
// Admin only: creating a booking emails the client, so the public must not be able to call it.
router.post("/", requireAdmin, validateBooking, async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: "Validation failed", details: errors.array() });

  try {
    const booking = await bookings.create({
      clientName: req.body.clientName,
      clientEmail: req.body.clientEmail,
      clientPhone: req.body.clientPhone || null,
      service: req.body.service,
      packageName: req.body.packageName,
      packageTier: req.body.packageTier,
      eventDate: req.body.eventDate,
      venue: req.body.venue || null,
      total: req.body.total,
      notes: req.body.notes || null,
      customItems: req.body.customItems || [],
    });

    await sendBookingConfirmation(booking).catch(err => console.error("Booking email failed:", err.message));

    res.status(201).json({ success: true, booking });
  } catch (err) {
    console.error("Booking creation error:", err);
    res.status(500).json({ error: "Failed to create booking" });
  }
});

// GET /api/bookings
router.get("/", requireAdmin, async (req, res) => {
  const all = await bookings.getAll();
  res.json({ data: all, count: all.length });
});

// GET /api/bookings/upcoming
router.get("/upcoming", requireAdmin, async (req, res) => {
  res.json({ data: await bookings.getUpcoming() });
});

// PATCH /api/bookings/:id/status
router.patch("/:id/status", requireAdmin, async (req, res) => {
  const { status } = req.body;
  const valid = ["confirmed", "in-progress", "completed", "cancelled"];
  if (!valid.includes(status)) return res.status(400).json({ error: "Invalid status" });
  const updated = await bookings.updateStatus(req.params.id, status);
  if (!updated) return res.status(404).json({ error: "Booking not found" });
  res.json(updated);
});

module.exports = router;
