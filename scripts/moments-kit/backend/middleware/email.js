const nodemailer = require("nodemailer");

// Configure transporter — swap SMTP details in .env for production
function createTransporter() {
  // If using Gmail: set EMAIL_SERVICE=gmail, EMAIL_USER, EMAIL_PASS
  // If using SMTP: set SMTP_HOST, SMTP_PORT, EMAIL_USER, EMAIL_PASS
  if (process.env.EMAIL_SERVICE === "gmail") {
    return nodemailer.createTransport({
      service: "gmail",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  if (process.env.SMTP_HOST) {
    return nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: parseInt(process.env.SMTP_PORT || "587"),
      secure: process.env.SMTP_SECURE === "true",
      auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
    });
  }
  // Dev fallback — logs to console, does not send
  return null;
}

// Escape anything a visitor typed before putting it into an email, so nobody
// can inject links or HTML into the emails you receive.
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function safe(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj || {})) {
    out[k] = Array.isArray(v) ? v.map(i => (i && typeof i === "object" ? safe(i) : esc(i))) : (v && typeof v === "object" ? v : (v == null ? v : esc(v)));
  }
  return out;
}

const BRAND_COLOR = "#CDACA1";
const DARK = "#2C2826";
const LINEN = "#DFD8C5";

function htmlWrap(body) {
  return `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#ECE4D7;font-family:'Georgia',serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#ECE4D7;padding:40px 20px;">
    <tr><td>
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#FAFAF8;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(44,40,38,0.1);">
        <!-- Header -->
        <tr><td style="background:${DARK};padding:32px 36px;text-align:center;">
          <h1 style="margin:0;color:#FAFAF8;font-size:24px;font-weight:400;letter-spacing:1px;">Moments &amp; Milestones</h1>
          <p style="margin:6px 0 0;color:${LINEN};font-size:11px;letter-spacing:3px;text-transform:uppercase;">Event Company · Cape Town</p>
        </td></tr>
        <!-- Body -->
        <tr><td style="padding:36px 36px 28px;">
          ${body}
        </td></tr>
        <!-- Footer -->
        <tr><td style="background:${LINEN};padding:20px 36px;text-align:center;">
          <p style="margin:0;color:#89999A;font-size:11px;">© 2025 Moments &amp; Milestones · Cape Town, South Africa</p>
          <p style="margin:4px 0 0;color:#89999A;font-size:11px;">hello@momentsandmilestones.co.za · +27 000 000 000</p>
        </td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;
}

async function sendEnquiryConfirmation(enquiry) {
  const transporter = createTransporter();
  const e = safe(enquiry);
  const html = htmlWrap(`
    <h2 style="margin:0 0 8px;color:${DARK};font-size:28px;font-weight:400;">Thank you, ${e.name}! ✨</h2>
    <p style="color:${BRAND_COLOR};font-size:13px;letter-spacing:2px;text-transform:uppercase;margin:0 0 24px;">We've received your enquiry</p>
    <p style="color:#4A433E;line-height:1.8;margin:0 0 20px;">We're so excited to help make your <strong>${e.eventType}</strong> unforgettable. Our team will review your details and get back to you within <strong>24 hours</strong> with a personalised quote.</p>
    <div style="background:#ECE4D7;border-radius:12px;padding:20px 24px;margin:0 0 24px;">
      <p style="margin:0 0 10px;color:#89999A;font-size:11px;letter-spacing:2px;text-transform:uppercase;">Your enquiry details</p>
      <table width="100%" cellpadding="4" cellspacing="0">
        <tr><td style="color:#89999A;font-size:13px;width:40%;">Event Type</td><td style="color:#2C2826;font-size:13px;">${e.eventType}</td></tr>
        ${e.eventDate ? `<tr><td style="color:#89999A;font-size:13px;">Event Date</td><td style="color:#2C2826;font-size:13px;">${e.eventDate}</td></tr>` : ""}
        ${e.packageTier ? `<tr><td style="color:#89999A;font-size:13px;">Package</td><td style="color:#2C2826;font-size:13px;">${e.packageTier}</td></tr>` : ""}
        ${e.estimatedTotal ? `<tr><td style="color:#89999A;font-size:13px;">Est. Budget</td><td style="color:#2C2826;font-size:13px;">${e.estimatedTotal}</td></tr>` : ""}
      </table>
    </div>
    <p style="color:#4A433E;line-height:1.8;margin:0 0 24px;">While you wait, feel free to browse our gallery or explore more packages on our website.</p>
    <div style="text-align:center;">
      <a href="${(process.env.FRONTEND_URL || "http://localhost:3000").split(",")[0].trim()}" style="display:inline-block;background:${BRAND_COLOR};color:#FAFAF8;padding:13px 30px;border-radius:24px;text-decoration:none;font-size:15px;">View Our Website</a>
    </div>
  `);

  if (!transporter) {
    console.log("[EMAIL - no transporter] Would send confirmation to:", enquiry.email);
    return;
  }
  await transporter.sendMail({
    from: `"Moments & Milestones" <${process.env.EMAIL_USER}>`,
    to: enquiry.email,
    subject: `✨ We received your enquiry — Moments & Milestones`,
    html,
  });
}

async function sendAdminNotification(enquiry) {
  const transporter = createTransporter();
  const adminEmail = process.env.ADMIN_EMAIL || process.env.EMAIL_USER;
  const e = safe(enquiry);
  const html = htmlWrap(`
    <h2 style="margin:0 0 8px;color:${DARK};font-size:26px;font-weight:400;">New Enquiry Received 🎉</h2>
    <p style="color:${BRAND_COLOR};font-size:13px;letter-spacing:2px;text-transform:uppercase;margin:0 0 24px;">${e.eventType}</p>
    <div style="background:#ECE4D7;border-radius:12px;padding:20px 24px;margin:0 0 24px;">
      <table width="100%" cellpadding="6" cellspacing="0">
        <tr><td style="color:#89999A;font-size:13px;width:35%;">Name</td><td style="color:#2C2826;font-size:13px;font-weight:600;">${e.name}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Email</td><td style="color:#2C2826;font-size:13px;"><a href="mailto:${e.email}" style="color:${BRAND_COLOR};">${e.email}</a></td></tr>
        <tr><td style="color:#89999A;font-size:13px;">WhatsApp</td><td style="color:#2C2826;font-size:13px;">${e.whatsapp || "Not provided"}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Event Type</td><td style="color:#2C2826;font-size:13px;">${e.eventType}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Event Date</td><td style="color:#2C2826;font-size:13px;">${e.eventDate || "Not specified"}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Package</td><td style="color:#2C2826;font-size:13px;">${e.packageTier || "Not specified"}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Est. Total</td><td style="color:#2C2826;font-size:13px;font-weight:600;">${e.estimatedTotal || "N/A"}</td></tr>
      </table>
    </div>
    ${e.message ? `<div style="background:#f5f5f0;border-left:3px solid ${BRAND_COLOR};padding:14px 18px;border-radius:4px;margin-bottom:20px;"><p style="margin:0;color:#4A433E;font-size:14px;line-height:1.7;font-style:italic;">"${e.message}"</p></div>` : ""}
    ${e.customItems && e.customItems.length > 0 ? `
    <div style="margin-bottom:20px;">
      <p style="color:#89999A;font-size:11px;letter-spacing:2px;text-transform:uppercase;margin:0 0 10px;">Custom Build Items</p>
      <ul style="margin:0;padding-left:18px;color:#4A433E;font-size:13px;line-height:2;">
        ${e.customItems.map(item => `<li>${item.name} — <strong>${item.price}</strong></li>`).join("")}
      </ul>
    </div>` : ""}
    <p style="color:#89999A;font-size:12px;text-align:center;">Enquiry ID: ${e.id} · Submitted: ${new Date(enquiry.createdAt).toLocaleString("en-ZA")}</p>
  `);

  if (!transporter) {
    console.log("[EMAIL - no transporter] Would notify admin about enquiry from:", enquiry.name);
    return;
  }
  await transporter.sendMail({
    from: `"M&M System" <${process.env.EMAIL_USER}>`,
    to: adminEmail,
    subject: `🎉 New Enquiry: ${enquiry.name} — ${enquiry.eventType}`,
    html,
  });
}

async function sendBookingConfirmation(booking) {
  const transporter = createTransporter();
  const b = safe(booking);
  const html = htmlWrap(`
    <h2 style="margin:0 0 8px;color:${DARK};font-size:28px;font-weight:400;">You're booked! 🎉</h2>
    <p style="color:${BRAND_COLOR};font-size:13px;letter-spacing:2px;text-transform:uppercase;margin:0 0 24px;">Booking Confirmation</p>
    <p style="color:#4A433E;line-height:1.8;margin:0 0 20px;">Hi <strong>${b.clientName}</strong>, your event is officially on our calendar. We can't wait to make it magical!</p>
    <div style="background:#ECE4D7;border-radius:12px;padding:20px 24px;margin:0 0 24px;">
      <table width="100%" cellpadding="6" cellspacing="0">
        <tr><td style="color:#89999A;font-size:13px;width:40%;">Service</td><td style="color:#2C2826;font-size:13px;">${b.service}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Package</td><td style="color:#2C2826;font-size:13px;">${b.packageName}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Date</td><td style="color:#2C2826;font-size:13px;font-weight:600;">${b.eventDate}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Venue</td><td style="color:#2C2826;font-size:13px;">${b.venue || "TBC"}</td></tr>
        <tr><td style="color:#89999A;font-size:13px;">Total</td><td style="color:#2C2826;font-size:13px;font-weight:600;color:${BRAND_COLOR};">${b.total}</td></tr>
      </table>
    </div>
    <p style="color:#4A433E;line-height:1.8;margin:0 0 8px;">Our team will reach out 48 hours before your event to confirm all final details. If you have any questions, reach us on WhatsApp anytime.</p>
  `);

  if (!transporter) {
    console.log("[EMAIL - no transporter] Would send booking confirmation to:", booking.clientEmail);
    return;
  }
  await transporter.sendMail({
    from: `"Moments & Milestones" <${process.env.EMAIL_USER}>`,
    to: booking.clientEmail,
    subject: `🎉 Booking Confirmed — ${booking.service}`,
    html,
  });
}

module.exports = { sendEnquiryConfirmation, sendAdminNotification, sendBookingConfirmation };
