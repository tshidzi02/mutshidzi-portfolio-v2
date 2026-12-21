# Mutshidzi Madzivhandila — Portfolio v2

React + Vite + Tailwind front end, Firebase back end.

| Part | What it does |
|---|---|
| **Firebase Hosting** | Serves the site at `https://<project-id>.web.app` |
| **Firestore `projects`** | Your project list, editable from `/admin` without redeploying |
| **Firestore `messages`** | Contact-form messages. Anyone can send one; only you can read them |
| **Firestore `access`** | Recruiter access codes that reveal your demo logins (admin → access tab) |
| **Firebase Auth (Google)** | Signs you in to `/admin`, locked to your email |
| **`firestore.rules`** | Enforces all of the above on the server |

The site also works with no Firebase at all. It shows the projects from `src/data/portfolio.js`, and the contact form falls back to email.

---

## 1. First-time setup: all in the VS Code terminal

Open this folder in VS Code, open the terminal (Ctrl + `), and run:

```powershell
.\scripts\setup-firebase.ps1
```

Answer the prompts. The script does everything, with no Firebase console needed:

1. installs or updates the Firebase CLI
2. signs you in (a browser tab opens once)
3. creates a new Firebase project, or uses one you already have
4. creates the web app and writes `.firebaserc` and `.env.local` (no copy-paste, so no hidden-character JSON errors)
5. creates the Firestore database in `africa-south1` (Johannesburg)
6. turns on Google sign-in for `/admin`
7. deploys the security rules and, if you say yes, puts the site live

If a step fails, wait a minute and run it again. Steps that are already done get skipped.

> If PowerShell says scripts are disabled, run this once:
> `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`
>
> If you've never used Firebase before, project creation can fail until you open
> https://console.firebase.google.com once and accept the terms.

## 2. Run it locally

```powershell
.\dev.ps1
```

This opens http://localhost:5173.

## 3. Deploy

```powershell
.\update.ps1
```

This builds the site and deploys the hosting and the security rules. Add `-HostingOnly` to skip the rules, or `-Message "what changed"` to also commit and push to git.

### The `update` command

```powershell
.\scripts\install-commands.ps1
```

Run this once, then reopen the terminal. After that, typing `update` inside the project folder deploys, and `dev` runs it locally. Both work in any of your projects that has an `update.ps1` or `dev.ps1`.

## 4. Admin page

Go to `https://<project-id>.web.app/admin` → **Sign in with Google** with your admin account.

- **Messages**: read, mark as read and delete contact-form messages. Use the email link to reply.
- **Projects**: press **Seed from file** once to copy `src/data/portfolio.js` into Firestore. After that you can add, edit, hide and reorder projects, and the live site updates straight away. **Reset from file** overwrites Firestore with the file again.

## 5. Updating with a new zip

When you get a new `mutshidzi-portfolio.zip`, leave it in **Downloads** and double-click **`Update_Portfolio.bat`**. It:

1. picks the newest `*portfolio*.zip` in Downloads
2. copies in only the changed files and backs up the old ones to `backups\<date>\`
3. never touches `.env.local`, `.firebaserc`, `node_modules` or `.git`
4. runs `npm install` only if `package.json` changed
5. restarts the local site, then asks whether to deploy

## Editing content

Everything on the page is in **`src/data/portfolio.js`**: your profile, projects, coursework, skills, experience and education. Lines marked `TODO` need your input (your exact degree name, your GlowSquare job title and dates, and your location).

- **Add a CV download button**: put the PDF in `public/` and set `cvUrl: '/YourCV.pdf'`.
- **Custom domain**: Firebase console → Hosting → Add custom domain.

## Folder map

```
src/data/portfolio.js   ← all the content
src/components/         ← page sections (Hero, Work, Sections, Contact, Chrome)
src/pages/Admin.jsx     ← /admin
src/lib/firebase.js     ← Firebase connection (lazy; falls back if not set up)
firestore.rules         ← security
firebase.json           ← hosting config
update.ps1 / dev.ps1    ← deploy / run
Update_Portfolio.bat    ← one-click zip updater
scripts/                ← setup + install-commands
```

## Demo logins + access codes

Some of your live apps need a sign-in. Recruiters get a code from you that unlocks the demo logins on your portfolio.

1. **Make a demo account in each app that has a sign-in.** Never share your real account. A Gmail "+" address gives you a separate account that still arrives in your inbox, e.g. `tshidzi02+demo@gmail.com`. Put a little sample data in it.
2. **Add the logins:** `/admin` → **access** → **Add login**. Pick the project, then fill in the sign-in page, username and password → **Save logins**.
3. **Make a code:** type who it's for (e.g. "Acme recruiter") → **Create code** → **Copy link**. Send that link, or just the code.
4. **Switch codes off** when a hiring round ends. Use one code per company, so turning one off doesn't affect the others.

Projects marked "Needs a demo login" (`hasDemo: true`) show a hint to visitors who haven't unlocked yet.

## Put your projects on GitHub

```powershell
.\scripts\publish-to-github.ps1 -Path "C:\path\to\project" -Name repo-name          # one project
.\scripts\publish-to-github.ps1 -List scripts\github-projects.csv                    # all of them
```

For the list, open `scripts\github-projects.csv` and fill in each project's folder in the `path` column. Rows without a path are skipped.

The script adds a safe `.gitignore`, then **checks for API keys and passwords** in the files and in older commits. If it finds one, it stops that project before anything is uploaded. Then it creates the repo, or reuses the one that's already there, and pushes. The links are saved in `scripts\github-results.csv`.

## Deploy ALL your Firebase sites in one go

1. Open `scripts\deploy-projects.csv` and put each project's folder in the `path` column. To get a folder's path, right-click it in File Explorer → **Copy as path**. The portfolio and Sidecar paths are already filled in.
2. Run:
   ```powershell
   .\scripts\deploy-all.ps1
   ```
   Or type `deployall` from any folder, after running `scripts\install-commands.ps1` again.

How it handles each project:
- **Has its own `update.ps1`** (like TexNest and Sidecar): runs that, so special steps such as TexNest's Cloud Run compiler still happen.
- **No `update.ps1`:** installs packages if needed, builds the front end, installs the Cloud Functions packages, then runs `firebase deploy` (website, functions and rules).
- **If one fails:** the others still deploy. You get a summary table at the end, and logs are saved in `scripts\deploy-logs\`.

Other ways to run it:
- **Only some projects:** `.\scripts\deploy-all.ps1 -Only texnest,giftly`
- **Leave a project out:** set its `enabled` column to `no`.
