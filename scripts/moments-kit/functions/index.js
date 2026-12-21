// Moments & Milestones API as a Firebase Cloud Function.
// Firebase Hosting sends every /api/** request here (see firebase.json).
//
// The Express app itself lives in ../backend. update.ps1 copies it into
// functions/app/ before each deploy, so edit the code in backend/, not here.

const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");

// Stored in Google Secret Manager, never in the code or the website.
const ADMIN_KEY = defineSecret("MM_ADMIN_KEY");
const EMAIL_PASS = defineSecret("MM_EMAIL_PASS");

let app = null;

exports.mmApi = onRequest(
  {
    region: "us-central1",
    secrets: [ADMIN_KEY, EMAIL_PASS],
    maxInstances: 3,
    memory: "256MiB",
    timeoutSeconds: 60,
    invoker: "public",
  },
  (req, res) => {
    // Load the app on the first request only. Loading it at deploy time is
    // what makes Firebase time out ("User code failed to load").
    if (!app) {
      process.env.MM_ADMIN_KEY = (ADMIN_KEY.value() || "").trim();
      const pass = (EMAIL_PASS.value() || "").trim();
      if (pass && pass !== "none") process.env.EMAIL_PASS = pass;
      process.env.USE_FIRESTORE = "1";
      app = require("./app/app");
    }
    return app(req, res);
  }
);
