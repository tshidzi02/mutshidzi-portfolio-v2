const express = require("express");
const { body, validationResult } = require("express-validator");
const { rateLimit } = require("express-rate-limit");
const { testimonials } = require("../db/database");
const requireAdmin = require("../middleware/adminAuth");

const router = express.Router();

const submitLimiter = rateLimit({ windowMs: 60 * 60 * 1000, max: 3, validate: { trustProxy: false }, message: { error: "Too many submissions." } });

// GET /api/testimonials — public, approved only
router.get("/", async (req, res) => {
  res.json({ data: await testimonials.getApproved() });
});

// GET /api/testimonials/all — admin: all
router.get("/all", requireAdmin, async (req, res) => {
  res.json({ data: await testimonials.getAll() });
});

// POST /api/testimonials — public submission
router.post("/", submitLimiter, [
  body("name").trim().notEmpty().withMessage("Name required").isLength({ max: 100 }),
  body("event").trim().notEmpty().withMessage("Event type required"),
  body("text").trim().notEmpty().withMessage("Review text required").isLength({ min: 20, max: 1000 }),
 ], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) return res.status(400).json({ error: "Validation failed", details: errors.array() });

  const t = await testimonials.create({
    name: req.body.name,
    event: req.body.event,
    text: req.body.text,
  });
  res.status(201).json({ success: true, message: "Thank you! Your review will appear after approval.", id: t.id });
});

// PATCH /api/testimonials/:id/approve — admin
router.patch("/:id/approve", requireAdmin, async (req, res) => {
  const t = await testimonials.approve(req.params.id);
  if (!t) return res.status(404).json({ error: "Testimonial not found" });
  res.json(t);
});

module.exports = router;
