# 🌸 Moments & Milestones — Full Stack Website

Cape Town boutique event design company. React frontend + Node.js/Express backend.

---

## 📁 Project Structure

```
moments-milestones/
├── frontend/                        # React app (Create React App)
│   ├── public/
│   │   └── index.html
│   ├── src/
│   │   ├── App.jsx                  # Root — assembles all sections
│   │   ├── index.js                 # React entry point
│   │   ├── data/
│   │   │   └── constants.js         # Colors, services, nav items, API base URL
│   │   ├── hooks/
│   │   │   ├── useApi.js            # useApi() hook + postEnquiry/postTestimonial
│   │   │   └── useScrollFade.js     # Intersection observer + scrollTo()
│   │   ├── styles/
│   │   │   └── global.css           # Fonts, animations, utility classes
│   │   ├── components/
│   │   │   ├── Navbar.jsx           # Fixed top navigation
│   │   │   ├── Footer.jsx           # Site footer
│   │   │   └── ServiceModal.jsx     # Service detail popup
│   │   └── sections/
│   │       ├── Hero.jsx             # Full-screen hero
│   │       ├── Services.jsx         # Service cards grid
│   │       ├── Packages.jsx         # Bronze/Silver/Gold tiers (fetches API)
│   │       ├── BuildYourOwn.jsx     # Live price calculator (fetches API)
│   │       ├── Gallery.jsx          # Photo masonry grid
│   │       ├── HowItWorks.jsx       # 3-step process
│   │       ├── Testimonials.jsx     # Reviews + submit form (fetches/posts API)
│   │       └── Contact.jsx          # Booking enquiry form (posts API)
│   ├── .env.example
│   └── package.json
│
└── backend/                         # Express API server
    ├── server.js                    # App entry, middleware, route mounting
    ├── db/
    │   └── database.js              # JSON file-based data layer (enquiries, bookings, testimonials)
    ├── routes/
    │   ├── enquiries.js             # POST/GET/PATCH/DELETE enquiries
    │   ├── bookings.js              # POST/GET/PATCH bookings
    │   ├── testimonials.js          # GET approved, POST submit, PATCH approve
    │   └── packages.js              # GET packages + BYO items
    ├── middleware/
    │   └── email.js                 # Nodemailer: client confirmation + admin notification
    ├── .env.example
    └── package.json
```

---

## 🚀 Getting Started

### 1. Backend

```bash
cd backend
cp .env.example .env          # fill in email credentials
npm install
npm run dev                   # starts on http://localhost:5000
```

### 2. Frontend

```bash
cd frontend
cp .env.example .env          # REACT_APP_API_URL=http://localhost:5000/api
npm install
npm start                     # starts on http://localhost:3000
```

---

## 🔌 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Health check |
| `POST` | `/api/enquiries` | Submit booking enquiry (rate limited) |
| `GET` | `/api/enquiries` | List all enquiries (admin) |
| `GET` | `/api/enquiries/stats` | Enquiry stats by status |
| `GET` | `/api/enquiries/:id` | Get single enquiry |
| `PATCH` | `/api/enquiries/:id/status` | Update status: new→contacted→booked→closed |
| `DELETE` | `/api/enquiries/:id` | Delete enquiry |
| `POST` | `/api/bookings` | Create booking |
| `GET` | `/api/bookings` | List all bookings |
| `GET` | `/api/bookings/upcoming` | Upcoming bookings sorted by date |
| `PATCH` | `/api/bookings/:id/status` | Update booking status |
| `GET` | `/api/testimonials` | Public — approved testimonials only |
| `GET` | `/api/testimonials/all` | Admin — all testimonials |
| `POST` | `/api/testimonials` | Submit review (rate limited) |
| `PATCH` | `/api/testimonials/:id/approve` | Approve a review |
| `GET` | `/api/packages` | All packages (all services) |
| `GET` | `/api/packages/byo` | Build-Your-Own item catalogue |
| `GET` | `/api/packages/:serviceKey` | Single service packages |

---

## 📧 Email Setup

Edit `backend/.env`:

**Gmail:**
```
EMAIL_SERVICE=gmail
EMAIL_USER=hello@momentsandmilestones.co.za
EMAIL_PASS=your_gmail_app_password     # use App Password, not login password
```

**Custom SMTP (e.g. Zoho, SendGrid):**
```
SMTP_HOST=smtp.zoho.com
SMTP_PORT=587
SMTP_SECURE=false
EMAIL_USER=hello@momentsandmilestones.co.za
EMAIL_PASS=your_smtp_password
```

When no email is configured, submissions are saved to JSON and logged — nothing breaks.

---

## 📦 Data Storage

All data is stored as JSON files in `backend/db/data/`:
- `enquiries.json` — all booking enquiries
- `bookings.json` — confirmed bookings
- `testimonials.json` — customer reviews (seeded with 4 on first run)

To migrate to a real database (PostgreSQL, MySQL) later, only `db/database.js` needs to change — all routes stay the same.

---

## 🎨 Customise

- **Contact details** — update phone/email/social links in `sections/Contact.jsx`
- **Package prices** — update in `backend/routes/packages.js` (one place, served to frontend)
- **Gallery photos** — replace `IMG_COLORS` placeholders in `sections/Gallery.jsx` with real `<img>` tags
- **Brand colours** — update `C` object in `data/constants.js`
- **Admin email** — set `ADMIN_EMAIL` in `backend/.env`

---

## 🌍 Deployment

**Backend** → Deploy to Railway, Render, or any Node host. Set env vars in dashboard.  
**Frontend** → Deploy to Vercel or Netlify. Set `REACT_APP_API_URL` to your deployed backend URL.

---

## 🔥 Firebase (live setup)

The site now runs on Firebase:

- **Website**: Firebase Hosting (`frontend/build`)
- **API**: Cloud Function `mmApi` (code in `backend/`, copied into `functions/app/` on deploy). Hosting sends `/api/**` to it, so the website calls `/api` on its own domain.
- **Data**: Firestore collections `mm_enquiries`, `mm_bookings`, `mm_testimonials`. On your laptop (`npm run dev`) it still uses the JSON files in `backend/db/data/`.
- **Admin routes** (listing enquiries/bookings, approving reviews, creating bookings) need the header `x-admin-key`. The key is in Secret Manager as `MM_ADMIN_KEY`.

| Task | Command (in this folder) |
|---|---|
| First-time setup | `.\scripts\setup-firebase.ps1` |
| Redeploy after changes | `.\update.ps1` (or `update`) |
| See enquiries | `.\scripts\show-enquiries.ps1` |
| Reviews waiting for approval | `.\scripts\show-enquiries.ps1 -Reviews` |
| Approve a review | `.\scripts\show-enquiries.ps1 -Approve <id>` |
| Domain status | `.\scripts\connect-domain.ps1 -Check` |
