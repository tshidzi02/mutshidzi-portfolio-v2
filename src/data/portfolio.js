// ─────────────────────────────────────────────────────────────
//  ALL PORTFOLIO CONTENT LIVES HERE.
//  Edit this file (or use /admin on the live site) to change what shows.
//  Projects in Firestore override the "projects" list below once you
//  press "Seed from file" on the admin page.
// ─────────────────────────────────────────────────────────────

export const profile = {
  firstName: 'Mutshidzi',
  lastName: 'Madzivhandila',
  role: 'Full-Stack Developer & Co-Founder building intelligent, production-grade systems',
  intro:
    'Self-taught and shipping. I build AI-powered web apps end to end — React front ends, Python and Node back ends, Firebase and cloud deployments — while studying Computer Science at UNISA.',
  location: 'Johannesburg, South Africa', // TODO: change back to "Cape Town, South Africa" if that's where you're applying from
  openToWork: true,
  github: 'https://github.com/tshidzi02',
  githubLabel: 'github.com/tshidzi02',
  email: 'tshidzi02@gmail.com',
  phone: '+27 68 675 3020',
  phoneHref: 'tel:+27686753020',
  availability: 'Open to opportunities · 2026',
  cvUrl: '', // e.g. '/Mutshidzi_Madzivhandila_CV.pdf' — put the PDF in /public and the button appears
  hireText:
    'Open to full-time, contract and remote roles in software development, full-stack engineering, AI integration and QA. I do my best work where I can own a product from idea to deployment.',
  hireTags: ['Full-Stack Dev', 'AI / LLM Integration', 'Automation', 'QA Engineering', 'Remote Ready'],
};

export const ticker = [
  'React', 'TypeScript', 'Vite', 'Tailwind', 'Python', 'Flask', 'FastAPI', 'Node.js',
  'Firebase', 'Cloud Run', 'PostgreSQL', 'OpenAI API', 'Claude API', 'C++', 'Qt',
  'LaTeX', 'Docker', 'Google Apps Script', 'PWA',
];

// category keys used for the filter tabs
export const categories = [
  { key: 'all', label: 'All' },
  { key: 'ai', label: 'AI Products' },
  { key: 'fullstack', label: 'Full-Stack & Firebase' },
  { key: 'automation', label: 'Automation' },
  { key: 'academic', label: 'Academic / CS' },
];

// status: 'live' | 'built' | 'academic'
export const projects = [
  {
    id: 'frontendjobs',
    title: 'FrontendJobs AI Platform',
    subtitle: 'AI-powered job search & CV generation SaaS',
    categories: ['ai', 'fullstack'],
    status: 'live',
    featured: true,
    hasDemo: true,
    tags: ['React / Vite', 'Flask', 'PostgreSQL', 'OpenAI API', 'Cloud Run', 'Cloud SQL', 'Firebase', 'JWT / OAuth', 'LaTeX'],
    points: [
      'Architected a full-stack SaaS with React + Flask, using OpenAI (GPT-4o-mini) to generate ATS-optimised CVs and cover letters tailored to each job description',
      'Engineered semantic similarity scoring with OpenAI embeddings and cosine similarity for live ATS match scores and skills-gap analysis',
      'Built two CV export pipelines: Word via docxtpl + Jinja2 templates, and PDF via a XeLaTeX template path with .pdf and .tex downloads',
      'RESTful Flask API with JWT auth and Google OAuth 2.0, containerised on Google Cloud Run with Cloud SQL (PostgreSQL); React front end on Firebase Hosting',
      'AI tools suite: Interview Prep, LinkedIn Bio Optimiser, Salary Estimator and Skills Gap Report',
      'Recruiter demo mode: one access code opens a pre-filled account that resets on every login, with a 14-step guided tour and a daily cap on AI calls',
      'AI budget guard: the cheapest model everywhere, repeat requests answered from a cache, and a hard monthly spending cap, so the live product runs on a few dollars a year',
    ],
    links: [{ label: 'Live Site', url: 'https://frontendjobs.co.za' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/FrontendJobs' }],
  },
  {
    id: 'texnest',
    title: 'TexNest',
    subtitle: 'Overleaf-style collaborative LaTeX editor',
    categories: ['fullstack'],
    status: 'live',
    featured: true,
    hasDemo: true,
    tags: ['React', 'TypeScript', 'CodeMirror 6', 'Firebase Auth', 'Firestore', 'Cloud Storage', 'Cloud Run', 'Docker', 'TeX Live'],
    points: [
      'Three-pane editor (files · source · live PDF) with LaTeX highlighting, a formatting toolbar and autocomplete for your own \\label and .bib keys',
      'Containerised compile service (Node/Express + full TeX Live + latexmk) on Cloud Run, routed through Firebase Hosting; supports pdfLaTeX, XeLaTeX and LuaLaTeX with automatic BibTeX/Biber',
      'Log parser that turns compiler errors into clickable file/line links; sandboxed compiles block reads outside the project',
      'Projects autosave to Firestore with binaries in Cloud Storage; 8 templates, Overleaf .zip import/export, version history and email-based sharing protected by security rules',
    ],
    links: [{ label: 'Live Site', url: 'https://texnest-mutshidzi.web.app/' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/texnest' }],
  },
  {
    id: 'codeteach',
    title: 'CodeTeach',
    subtitle: 'AI code learning studio',
    categories: ['ai'],
    status: 'live',
    featured: true,
    hasDemo: true,
    tags: ['JavaScript', 'Claude API', 'Web Speech API', 'HTML5 / CSS3'],
    points: [
      'Fully client-side AI teaching platform with four modules — File Teacher, Project Teacher, Code Compare and Code Analyzer — on the Anthropic Claude API',
      'Line-by-line code commentary with step-by-step flow summaries and a voice that reads the explanation aloud',
      'Multi-voice text-to-speech engine with 5 AI personality styles, adjustable speed (0.01×–3×) and two teaching modes',
      'Side-by-side diff engine with colour-coded changes and an AI explanation of what changed and why; GitHub repo import with file and line references',
    ],
    links: [
      { label: 'Live Site', url: 'https://codeteach-mutshidzi.web.app/' },
      { label: 'GitHub', url: 'https://github.com/tshidzi02/codeteach' },
    ],
  },
  {
    id: 'unisa-tracker',
    title: 'UNISA Study Tracker',
    subtitle: 'Offline-first progressive web app',
    categories: ['fullstack'],
    status: 'live',
    featured: false,
    tags: ['Node.js', 'Express', 'PWA', 'Service Worker', 'JavaScript'],
    points: [
      'Full-stack PWA tracking 9 university modules: dashboard, assessments, learning-unit progress and resources',
      'Works fully offline with a service-worker cache and localStorage; installable on iPhone, iPad and Android without an app store',
      'Dependency-aware round-robin schedule generator that enforces study-before-assessment ordering against real deadlines',
      'Missed-day detection that regenerates the schedule forward while preserving completed work',
    ],
    links: [
      { label: 'Live Site', url: 'https://unisa-tracker-mutshidzi.web.app/' },
      { label: 'GitHub', url: 'https://github.com/tshidzi02/unisa-tracker' },
    ],
  },
  {
    id: 'trip-planner',
    title: 'Family Trip Planner',
    subtitle: 'Collaborative travel app with an AI itinerary optimiser',
    categories: ['fullstack', 'ai'],
    status: 'live',
    featured: false,
    tags: ['React / Vite', 'Tailwind', 'Firebase Functions', 'Firestore', 'Leaflet', 'OSRM', 'jsPDF'],
    points: [
      'Ten-page shared planner for a group trip: voting on activities, AI itinerary optimiser, shared budget and day plans',
      'Interactive route map built on Leaflet with OSRM routing between stops',
      'Serverless back end on Firebase Cloud Functions + Firestore so the whole family sees changes live',
      'One-click PDF export of the final itinerary with jsPDF',
    ],
    links: [{ label: 'Live Site', url: 'https://durbanfamilytrip.web.app' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/family-trip-app' }],
  },
  {
    id: 'giftly',
    title: 'Giftly',
    subtitle: 'Gift registry with fair-share claiming',
    categories: ['fullstack'],
    status: 'live',
    featured: false,
    hasDemo: true,
    tags: ['React / Vite', 'Firebase Functions', 'Firestore', 'Web Scraping'],
    points: [
      'Gift registry where each gifter gets a unique code and claims gifts against a fixed "5-star" budget, so no one over- or under-gives',
      'Claiming runs through Firebase Cloud Functions + Firestore so each gift and each code is tracked in one place',
      'Imports products straight from South African retailer links (Takealot and others)',
    ],
    links: [{ label: 'Live Site', url: 'https://giftly-ae2bc.web.app' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/giftly' }],
  },
  {
    id: 'exam-2026',
    title: 'Mutshidzi’s Exam Helper',
    subtitle: 'AI study system for 8 CS & maths modules',
    categories: ['ai', 'academic'],
    status: 'live',
    featured: false,
    hasDemo: true,
    tags: ['React', 'TypeScript', 'Tailwind', 'OpenAI API', 'Vite'],
    points: [
      'Study dashboard across 8 modules with exam dates, year-mark and final-mark calculator and full-text search',
      'Notes Studio and Card Studio for generating colour-coded study packs, A5 flashcards and mock exams from course material',
      'AI study tutor grounded in each module\'s own notes, with an Exam Day Mode that locks the tutor during exam windows',
      'Node/Express server on Cloud Run behind Google sign-in; one AI adapter with answer caching and a hard monthly spending cap. My real app is private (my own study data), so recruiters get a separate demo copy with sample data',
    ],
    links: [{ label: 'Overview', url: 'https://exam-2026-mutshidzi.web.app/' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/exam-2026' }],
  },
  {
    id: 'audiobook',
    title: 'Graphic Audiobook Maker',
    subtitle: 'Books → multi-voice audiobooks',
    categories: ['ai', 'fullstack'],
    status: 'live',
    featured: false,
    hasDemo: true,
    tags: ['React / Vite', 'Node / Express', 'Cloud Run', 'Cloud Storage', 'Claude API', 'Gemini TTS', 'OpenAI TTS', 'ElevenLabs', 'ffmpeg'],
    points: [
      'Turns a PDF, EPUB, Word file or web article into an audiobook: one narrator, a performed reading, or a full cast with a distinct voice for every character',
      'An AI "director" (Claude or OpenAI) splits each chapter into lines, attributes them to speakers and adds acting directions, pauses and emotion tags, with a rule-based fallback that needs no AI',
      'Voices from Google Gemini, OpenAI or ElevenLabs; lines in the same voice are batched into one request, and recordings are cached so re-casting only pays for the lines that changed',
      'Node/Express API on Cloud Run with Cloud Storage and ffmpeg for MP3 chapters and a full-book M4B; password-protected React front end on Firebase Hosting with a monthly usage cap',
    ],
    links: [{ label: 'Live Site', url: 'https://my-audiobook-238a2.web.app/' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/audiobook-maker' }],
  },
  {
    id: 'sidecar',
    title: 'Sidecar',
    subtitle: 'AI interview practice coach',
    categories: ['ai'],
    status: 'live',
    featured: false,
    hasDemo: true,
    tags: ['JavaScript', 'Web Speech API', 'Claude API', 'OpenAI API', 'Cloud Functions', 'pdf.js', 'mammoth'],
    points: [
      'Live captioning with the Web Speech API — continuous recognition with interim results and an auto-restart loop for long sessions',
      'Reads a CV and job spec in the browser (pdf.js for PDF, mammoth for Word) and drafts a STAR-structured answer to the latest question',
      'API keys never reach the browser: a server-side proxy (Flask locally, Cloud Functions in production) holds them, with an access code and rate limits guarding the live AI mode',
      'Works without any key in Simulation mode, so anyone can try the interface; live mode uses Claude Haiku with prompt caching, answer reuse and a monthly spending cap',
    ],
    links: [{ label: 'Live Site', url: 'https://sidecar-mutshidzi.web.app/' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/sidecar' }],
  },
  {
    id: 'seird',
    title: 'SEIR/SEIRD Epidemiological Simulator',
    subtitle: 'Compartmental disease-spread modelling',
    categories: ['academic'],
    status: 'academic',
    featured: false,
    tags: ['MATLAB', 'ODE Solvers', 'Model Fitting', 'RMSE / AIC'],
    points: [
      'Compartmental simulation using SEIR and SEIRD differential-equation models',
      'Numerical ODE solvers tracking Susceptible, Exposed, Infected, Recovered and Deceased populations over time',
      'Fits both models to the same synthetic COVID-like data and compares them with RMSE and AIC, with code that reproduces every figure',
    ],
    links: [{ label: 'GitHub', url: 'https://github.com/tshidzi02/seird-seir-comparison-matlab' }],
  },
  {
    id: 'algo-lib',
    title: 'Algorithms & Data Structures Library',
    subtitle: 'CS fundamentals in Python & Java',
    categories: ['academic'],
    status: 'academic',
    featured: false,
    tags: ['Python', 'Java', 'Big-O', 'DSA'],
    points: [
      'Binary search, quicksort, merge sort, DFS and BFS implemented in Python and Java',
      'Benchmarked across input sizes with Big-O analysis to justify data-structure choices',
      '30+ logic challenges using dynamic programming, recursion and greedy strategies',
    ],
    links: [{ label: 'Live Visualiser', url: 'https://tshidzi02.github.io/algo-ds-library/' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/algo-ds-library' }],
  },
  {
    id: 'task-manager',
    title: 'React Task Manager',
    subtitle: 'Component-based single-page app',
    categories: ['fullstack'],
    status: 'live',
    featured: false,
    tags: ['React', 'React Router', 'JavaScript', 'CSS Grid'],
    points: [
      'React SPA with React Router for client-side navigation',
      'Real-time search and multi-criteria filtering with useState / useEffect',
      'Reusable components and clear separation of concerns',
    ],
    links: [
      { label: 'Live Site', url: 'https://task-manager-mutshidzi.web.app/' },
      { label: 'GitHub', url: 'https://github.com/tshidzi02/React-Task-Manager' },
    ],
  },
  {
    id: 'budget',
    title: 'Automated Budget Management System',
    subtitle: 'Google Sheets engine + React dashboard',
    categories: ['automation'],
    status: 'live',
    featured: false,
    tags: ['Google Apps Script', 'Google Sheets', 'React', 'Node / Express', 'Recharts'],
    points: [
      'Apps Script functions that automate categorisation, calculations and monthly summaries in a calendar-style spending sheet',
      'Ported the calculation engine to a React 18 + Node/Express app with Recharts visualisations',
    ],
    links: [{ label: 'View Sheet', url: 'https://docs.google.com/spreadsheets/d/1FBFnQ15zXigUEketGBJjX2EtTm_3x0Mpv2ssYiINVJM/edit?usp=sharing' }],
  },
  {
    id: 'payslip',
    title: 'Automated Payslip Generator',
    subtitle: 'Payroll document automation',
    categories: ['automation'],
    status: 'live',
    featured: false,
    tags: ['Google Apps Script', 'Google Docs', 'Google Sheets'],
    points: [
      'Turns payroll rows in Sheets into formatted payslip documents automatically',
      'Populates employee details, salary calculations and deductions at scale, removing manual payroll work',
    ],
    links: [{ label: 'View Sheet', url: 'https://docs.google.com/spreadsheets/d/1iCLU8PQljdzD5Qsh7Npvf0n8etp6_djucTL3imP48MI/edit?usp=sharing' }],
  },
  {
    id: 'moments',
    title: 'Moments & Milestones',
    subtitle: 'Boutique events business — Co-Founder',
    categories: [],
    status: 'live',
    featured: false,
    tags: ['Co-Founder', 'React', 'Express', 'Firebase', 'Firestore', 'Brand Systems', 'Vendor Coordination'],
    points: [
      'Built the brand\'s digital identity from scratch — logo, social assets and client materials as HTML/CSS components exported to PNG',
      'Business website: React front end with a build-your-own package calculator and enquiry form, backed by an Express API on Firebase Cloud Functions and Firestore, with email notifications and admin-only client data',
      'Reusable templates for proposals, PJ parties, birthdays and romantic set-ups for consistent output across event types',
      'Runs end-to-end delivery: client brief, vendor allocation (florals, catering, photography) and on-the-day execution across concurrent events',
    ],
    links: [{ label: 'Live Site', url: 'https://momentsandmilestones.co.za' }, { label: 'GitHub', url: 'https://github.com/tshidzi02/moments-and-milestones' }],
  },
];

// UNISA coursework — what was actually built or solved in each module
export const coursework = [
  {
    code: 'COS2611',
    name: 'Programming: Data Structures',
    lang: 'C++',
    work: [
      'Wildlife Corridor Network — graph of Southern African parks with adjacency list + matrix, BFS traversal and Dijkstra shortest paths',
      'Sorting benchmark — Bubble Sort vs Heap Sort timed on 100, 1 000 and 5 000 random elements with complexity report',
    ],
  },
  {
    code: 'COS2614',
    name: 'Programming: Contemporary Concepts',
    lang: 'C++ / Qt',
    work: ['Vehicle Rental System with a Qt GUI — dialogs, widgets, layouts, signals and slots'],
  },
  {
    code: 'COS3751',
    name: 'Techniques of Artificial Intelligence',
    lang: 'Theory',
    work: ['State-space search (8-puzzle), heuristic search and knowledge representation in logic'],
  },
  {
    code: 'COS3761',
    name: 'Formal Logic 3',
    lang: 'Theory',
    work: ['Propositional and predicate logic — all assignments completed'],
  },
  {
    code: 'APM2616',
    name: 'Computer Algebra',
    lang: 'MuPAD',
    work: ['Systems of differential equations, Fibonacci and prime-finding procedures, Fourier partial-sum plots — typeset in LaTeX'],
  },
  {
    code: 'APM1513',
    name: 'Applied Linear Algebra',
    lang: 'GLPK',
    work: ['Linear-programming models solved with GLPK'],
  },
  {
    code: 'MAT2612',
    name: 'Introduction to Discrete Mathematics',
    lang: 'Theory',
    work: ['Induction, combinatorics, relations, Warshall\'s algorithm, posets, Boolean algebra and Karnaugh maps'],
  },
  {
    code: 'COS1521',
    name: 'Computer Systems: Fundamental Concepts',
    lang: 'Theory',
    work: ['Computer systems fundamentals — assessments 1, 2, 3 and 5 completed'],
  },
];

export const experience = [
  {
    title: 'QA & Product Documentation',
    org: 'GlowSquare', // TODO: add your official job title and dates
    period: '2026',
    points: [
      'Tested the full vendor lifecycle end to end and found a critical bug where booking slots were not generating',
      'Produced a 7-part video user guide (OBS + Canva) for the platform',
    ],
  },
  {
    title: 'Co-Founder',
    org: 'Moments & Milestones',
    period: 'Present',
    points: ['Brand, digital presence and end-to-end event delivery for a boutique events business'],
  },
];

export const education = [
  {
    title: 'Computer Science modules',
    org: 'University of South Africa (UNISA)',
    period: '2026',
    note: 'Data structures, AI, formal logic, discrete maths, linear algebra, computer algebra, Qt programming',
  },
  {
    title: 'Health Sciences studies',
    org: 'Stellenbosch University',
    period: '', // optional: add the years you studied, e.g. '2021 — 2023'
    note: 'Coursework in anatomy, physiology, molecular medicine and immunology',
  },
];

export const skills = [
  { title: 'Front End', items: ['React', 'TypeScript', 'JavaScript', 'Vite', 'Tailwind CSS', 'HTML5 / CSS3', 'PWA / Service Workers', 'CodeMirror'] },
  { title: 'Back End & Data', items: ['Python', 'Flask', 'FastAPI', 'Node.js / Express', 'PostgreSQL', 'SQLite', 'Firestore', 'REST APIs'] },
  { title: 'AI & Cloud', items: ['OpenAI API', 'Claude API', 'Embeddings', 'ElevenLabs TTS', 'Firebase', 'Cloud Run', 'Cloud SQL', 'Docker'] },
  { title: 'CS & Tools', items: ['C++', 'Qt', 'Java', 'Algorithms & Big-O', 'LaTeX', 'Git / GitHub', 'PowerShell / WSL', 'QA Testing'] },
];
