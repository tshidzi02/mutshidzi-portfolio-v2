// Data layer for Moments & Milestones.
//
// On Firebase (Cloud Functions) data lives in Firestore, because a server's
// disk is wiped every time it restarts. On your laptop (npm run dev) it keeps
// using the JSON files in db/data/, exactly like before.
//
// Every function returns a Promise, so routes call them with `await`.

const fs = require("fs");
const path = require("path");
const { randomUUID } = require("crypto");

const IN_CLOUD = Boolean(process.env.K_SERVICE || process.env.FUNCTION_TARGET || process.env.USE_FIRESTORE);
const PREFIX = process.env.MM_COLLECTION_PREFIX || "mm_";

const SEED_TESTIMONIALS = [
  { name: "Nomvula T.", event: "Proposal Setup", text: "The setup was absolutely breathtaking. He said yes with tears in his eyes. Every detail was perfect — the candles, rose petals, the neon sign. Worth every cent!" },
  { name: "Lerato M.", event: "Anniversary", text: "I didn't worry about a single thing on our anniversary night. Moments & Milestones handled everything beautifully. Guests still talk about the décor months later." },
  { name: "Sipho K.", event: "Birthday Party", text: "My daughter's 25th birthday was incredible! The balloon arch and backdrop were stunning. Everyone wanted to know who did the setup!" },
  { name: "Aisha D.", event: "Valentine's Setup", text: "He organised a Valentine's surprise through them and I was completely speechless. The room was transformed into something magical. 10/10 ✨" },
];

const now = () => new Date().toISOString();
const newest = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt));

// ─── Storage back ends ───────────────────────────────────────────
// Both expose: all(name), get(name,id), put(name,record), remove(name,id)

function jsonStore() {
  const DIR = path.join(__dirname, "data");
  const file = name => path.join(DIR, `${name}.json`);
  const read = name => { try { return JSON.parse(fs.readFileSync(file(name), "utf8")); } catch { return []; } };
  const write = (name, rows) => fs.writeFileSync(file(name), JSON.stringify(rows, null, 2));
  return {
    init() {
      if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
      for (const n of ["enquiries", "bookings"]) if (!fs.existsSync(file(n))) write(n, []);
      if (!fs.existsSync(file("testimonials"))) {
        write("testimonials", SEED_TESTIMONIALS.map(t => ({ id: randomUUID(), ...t, approved: true, createdAt: now() })));
      }
    },
    async all(name) { return read(name); },
    async get(name, id) { return read(name).find(r => r.id === id) || null; },
    async put(name, record) {
      const rows = read(name);
      const i = rows.findIndex(r => r.id === record.id);
      if (i === -1) rows.unshift(record); else rows[i] = record;
      write(name, rows);
      return record;
    },
    async remove(name, id) {
      const rows = read(name);
      const left = rows.filter(r => r.id !== id);
      write(name, left);
      return left.length < rows.length;
    },
  };
}

function firestoreStore() {
  const admin = require("firebase-admin");
  if (!admin.apps.length) admin.initializeApp();
  const db = admin.firestore();
  const col = name => db.collection(PREFIX + name);
  let seeded = null;
  return {
    init() {},
    async seedTestimonials() {
      if (!seeded) {
        seeded = (async () => {
          const snap = await col("testimonials").limit(1).get();
          if (!snap.empty) return;
          const batch = db.batch();
          for (const t of SEED_TESTIMONIALS) {
            const id = randomUUID();
            batch.set(col("testimonials").doc(id), { id, ...t, approved: true, createdAt: now() });
          }
          await batch.commit();
        })().catch(err => { seeded = null; throw err; });
      }
      return seeded;
    },
    async all(name) {
      if (name === "testimonials") await this.seedTestimonials();
      const snap = await col(name).get();
      return snap.docs.map(d => d.data()).sort(newest);
    },
    async get(name, id) {
      const doc = await col(name).doc(id).get();
      return doc.exists ? doc.data() : null;
    },
    async put(name, record) {
      await col(name).doc(record.id).set(record);
      return record;
    },
    async remove(name, id) {
      const ref = col(name).doc(id);
      const doc = await ref.get();
      if (!doc.exists) return false;
      await ref.delete();
      return true;
    },
  };
}

const store = IN_CLOUD ? firestoreStore() : jsonStore();

function init() { store.init(); }

async function setStatus(name, id, status) {
  const item = await store.get(name, id);
  if (!item) return null;
  return store.put(name, { ...item, status, updatedAt: now() });
}

// ─── ENQUIRIES ───────────────────────────────────────────────────
const enquiries = {
  create: data => store.put("enquiries", { id: randomUUID(), ...data, status: "new", createdAt: now() }),
  getAll: () => store.all("enquiries"),
  getById: id => store.get("enquiries", id),
  updateStatus: (id, status) => setStatus("enquiries", id, status),
  delete: id => store.remove("enquiries", id),
  async getStats() {
    const all = await store.all("enquiries");
    const count = s => all.filter(e => e.status === s).length;
    return { total: all.length, new: count("new"), contacted: count("contacted"), booked: count("booked"), closed: count("closed") };
  },
};

// ─── BOOKINGS ────────────────────────────────────────────────────
const bookings = {
  create: data => store.put("bookings", { id: randomUUID(), ...data, status: "confirmed", createdAt: now() }),
  getAll: () => store.all("bookings"),
  async getUpcoming() {
    const today = new Date();
    return (await store.all("bookings"))
      .filter(b => b.eventDate && new Date(b.eventDate) >= today)
      .sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate));
  },
  updateStatus: (id, status) => setStatus("bookings", id, status),
};

// ─── TESTIMONIALS ────────────────────────────────────────────────
const testimonials = {
  getApproved: async () => (await store.all("testimonials")).filter(t => t.approved),
  getAll: () => store.all("testimonials"),
  create: data => store.put("testimonials", { id: randomUUID(), ...data, approved: false, createdAt: now() }),
  async approve(id) {
    const t = await store.get("testimonials", id);
    if (!t) return null;
    return store.put("testimonials", { ...t, approved: true });
  },
};

module.exports = { init, enquiries, bookings, testimonials, IN_CLOUD };
