# Complete Firebase setup from the VS Code terminal - no Firebase console needed.
# Run from the project folder:   .\scripts\setup-firebase.ps1
#
# It will:
#   1. install / update the Firebase CLI
#   2. sign you in
#   3. create a new Firebase project (or use one you already have)
#   4. create the web app and write .firebaserc + .env.local
#   5. create the Firestore database (Johannesburg region)
#   6. turn on Google sign-in for /admin
#   7. deploy the security rules, then (optionally) the site
# Safe to run again: steps that are already done are skipped.

$ErrorActionPreference = 'Continue'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$utf8NoBom = New-Object System.Text.UTF8Encoding($false)

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }
function Fail($msg) { Write-Host $msg -ForegroundColor Red; exit 1 }
function FbJson {
  # runs a firebase command with --json and returns the parsed .result (or $null)
  $out = (& firebase @args --json 2>$null) | Out-String
  try { return ($out | ConvertFrom-Json).result } catch { return $null }
}

# 1. Node + Firebase CLI ------------------------------------------------------
Step "Checking Node.js"
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Fail "Node.js isn't installed. Install the LTS version from https://nodejs.org, reopen VS Code, then run this again."
}
node -v

Step "Installing / updating the Firebase CLI"
npm install -g firebase-tools@latest
if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) {
  Fail "firebase wasn't found after installing. Close VS Code completely, reopen it, and run this again."
}
firebase --version

# 2. Sign in ------------------------------------------------------------------
Step "Signing in (a browser tab opens the first time)"
firebase login
$account = ''
$who = (firebase login:list 2>$null) | Out-String
$m = [regex]::Match($who, '[\w\.\-+]+@[\w\.\-]+\.\w+')
if ($m.Success) { $account = $m.Value }
if ($account) { Write-Host "Signed in as $account" }

# 3. Project ------------------------------------------------------------------
Step "Firebase project"
$projectId = ''
if (Test-Path '.firebaserc') {
  try { $projectId = ((Get-Content '.firebaserc' -Raw) | ConvertFrom-Json).projects.default } catch { }
  if ($projectId -eq 'your-firebase-project-id') { $projectId = '' }
}
if ($projectId) {
  $ans = Read-Host "This folder already uses project '$projectId'. Keep it? (Y/n)"
  if ($ans -match '^[nN]') { $projectId = '' }
}
if (-not $projectId) {
  $choice = Read-Host "Create a NEW Firebase project? (Y/n)  (n = use one you already have)"
  if ($choice -match '^[nN]') {
    firebase projects:list
    $projectId = (Read-Host "Type the Project ID to use").Trim()
  } else {
    $suggest = "mutshidzi-portfolio-" + (Get-Random -Minimum 1000 -Maximum 9999)
    Write-Host "Project IDs must be unique worldwide: 6-30 characters, lowercase letters, numbers and dashes."
    $projectId = (Read-Host "Project ID [$suggest]").Trim()
    if (-not $projectId) { $projectId = $suggest }
    firebase projects:create $projectId --display-name "Mutshidzi Portfolio"
    if ($LASTEXITCODE -ne 0) {
      Write-Host ""
      Write-Host "Couldn't create the project. Common reasons:" -ForegroundColor Yellow
      Write-Host " - the ID is taken: run this script again with a different ID"
      Write-Host " - first time using Firebase: open https://console.firebase.google.com once,"
      Write-Host "   accept the terms, then run this script again"
      Write-Host " - Google's free project limit reached: delete an old project or reuse one (answer n)"
      exit 1
    }
  }
}
if (-not $projectId) { Fail "No project ID given." }

$rc = "{`n  `"projects`": {`n    `"default`": `"$projectId`"`n  }`n}`n"
[IO.File]::WriteAllText((Join-Path $root '.firebaserc'), $rc, $utf8NoBom)
Write-Host ".firebaserc -> $projectId"

# 4. Web app + .env.local -----------------------------------------------------
Step "Web app config"
$apps = FbJson apps:list WEB --project $projectId
$appId = $null
if ($apps) {
  $match = @($apps | Where-Object { $_.displayName -eq 'Default Web App' })
  if ($match.Count -gt 0) { $appId = $match[0].appId } else { $appId = @($apps)[0].appId }
}
if (-not $appId) {
  Write-Host "Creating a web app..."
  $created = FbJson apps:create WEB "Default Web App" --project $projectId
  if ($created) { $appId = $created.appId }
}
if (-not $appId) { Fail "Couldn't create or find a web app. Run the script again in a minute (new projects take a moment)." }

$cfg = @{}
$sdk = FbJson apps:sdkconfig WEB $appId --project $projectId
if ($sdk) {
  $obj = $sdk
  if ($sdk.sdkConfig) { $obj = $sdk.sdkConfig }
  foreach ($k in 'apiKey','authDomain','projectId','storageBucket','messagingSenderId','appId') { $cfg[$k] = $obj.$k }
}
if (-not $cfg['apiKey']) { Fail "Couldn't read the web app config. Run the script again in a minute." }

$admin = Read-Host "Google account allowed into /admin [$(if ($account) { $account } else { 'tshidzi02@gmail.com' })]"
$admin = $admin.Trim()
if (-not $admin) { if ($account) { $admin = $account } else { $admin = 'tshidzi02@gmail.com' } }

$envText = @"
VITE_FIREBASE_API_KEY=$($cfg['apiKey'])
VITE_FIREBASE_AUTH_DOMAIN=$($cfg['authDomain'])
VITE_FIREBASE_PROJECT_ID=$($cfg['projectId'])
VITE_FIREBASE_STORAGE_BUCKET=$($cfg['storageBucket'])
VITE_FIREBASE_MESSAGING_SENDER_ID=$($cfg['messagingSenderId'])
VITE_FIREBASE_APP_ID=$($cfg['appId'])
VITE_ADMIN_EMAIL=$admin
"@
[IO.File]::WriteAllText((Join-Path $root '.env.local'), $envText, $utf8NoBom)
Write-Host ".env.local written."

# admin email into the rules, and the sign-in support email into firebase.json
$rulesPath = Join-Path $root 'firestore.rules'
$rules = [IO.File]::ReadAllText($rulesPath)
$rules = [regex]::Replace($rules, "request\.auth\.token\.email == '[^']*'", "request.auth.token.email == '$admin'")
[IO.File]::WriteAllText($rulesPath, $rules, $utf8NoBom)

$supportEmail = $admin
if ($account) { $supportEmail = $account }   # Google requires the signed-in account here
$fjPath = Join-Path $root 'firebase.json'
$fj = [IO.File]::ReadAllText($fjPath)
$fj = [regex]::Replace($fj, '"supportEmail":\s*"[^"]*"', "`"supportEmail`": `"$supportEmail`"")
[IO.File]::WriteAllText($fjPath, $fj, $utf8NoBom)
Write-Host "Admin: $admin"

# 5. Firestore database -------------------------------------------------------
Step "Firestore database"
$dbs = FbJson firestore:databases:list --project $projectId
$hasDefault = $false
if ($dbs) { $hasDefault = @($dbs | Where-Object { $_.name -like '*/databases/(default)' }).Count -gt 0 }
if ($hasDefault) {
  Write-Host "Already exists - skipping."
} else {
  # brand-new projects need the Firestore + Auth APIs switched on first
  $apis = 'firestore.googleapis.com', 'identitytoolkit.googleapis.com'
  if (Get-Command gcloud -ErrorAction SilentlyContinue) {
    Write-Host "Switching on the Firestore and Authentication APIs..."
    gcloud services enable @apis --project $projectId
  }
  $made = $false
  for ($try = 1; $try -le 4 -and -not $made; $try++) {
    firebase firestore:databases:create "(default)" --location africa-south1 --project $projectId
    if ($LASTEXITCODE -eq 0) { $made = $true; break }
    if ($try -eq 1) {
      $url = "https://console.developers.google.com/apis/api/firestore.googleapis.com/overview?project=$projectId"
      Write-Host ""
      Write-Host "Opening a page in your browser. Click the blue ENABLE button, then come back here." -ForegroundColor Yellow
      Start-Process $url
      Read-Host "Press Enter after you've clicked Enable"
    } else {
      Write-Host "Not ready yet - waiting 30 seconds and trying again ($try of 4)..." -ForegroundColor Yellow
      Start-Sleep -Seconds 30
    }
  }
  if (-not $made) { Fail "Couldn't create the database yet. Wait 2 minutes and run the script again (it skips finished steps)." }
}

# 6 + 7. Google sign-in + rules ----------------------------------------------
Step "Turning on Google sign-in and deploying security rules"
firebase deploy --only "auth,firestore" --project $projectId
if ($LASTEXITCODE -ne 0) {
  Write-Host ""
  Write-Host "That step failed. Wait a minute (new projects need time to switch everything on) and run the script again." -ForegroundColor Yellow
  exit 1
}

Step "Installing packages"
npm install

$go = Read-Host "Build and put the site live now? (Y/n)"
if ($go -notmatch '^[nN]') {
  npm run build
  if ($LASTEXITCODE -eq 0) { firebase deploy --only hosting --project $projectId }
}

Step "All set"
Write-Host "Site:   https://$projectId.web.app"
Write-Host "Admin:  https://$projectId.web.app/admin   (sign in with $admin)"
Write-Host ""
Write-Host "From now on:"
Write-Host "  .\dev.ps1     run it locally"
Write-Host "  .\update.ps1  build + deploy"
Write-Host "  .\scripts\install-commands.ps1   once, to get the 'update' and 'dev' commands"
