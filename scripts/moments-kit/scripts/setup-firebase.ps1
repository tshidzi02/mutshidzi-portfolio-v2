# Moments & Milestones -> Firebase (website + API + database), one-time setup.
#
# Run from the Moments & Milestones folder:   .\scripts\setup-firebase.ps1
# Safe to run again: finished steps are skipped.
#
# What it does
#   1. Firebase project (new one, or TexNest's if Google won't allow another)
#   2. Blaze plan (needed for the API), plus a R200/month spending alert
#   3. Firestore database in Johannesburg (africa-south1)
#   4. Web address  <name>.web.app
#   5. Admin key + email password, stored in Google Secret Manager
#   6. Builds and deploys the website and the API
#   7. Connects momentsandmilestones.co.za

param(
  [string]$Project,
  [string]$Site,
  [string]$Domain = 'momentsandmilestones.co.za',
  [switch]$SkipDomain
)

$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
Set-Location $root

function Step($t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Ok($t)   { Write-Host "  $t" -ForegroundColor Green }
function Warn($t) { Write-Host "  $t" -ForegroundColor Yellow }
function Bad($t)  { Write-Host "  $t" -ForegroundColor Red }
function Ask($q, $def) {
  $a = Read-Host "$q [$def]"
  if ([string]::IsNullOrWhiteSpace($a)) { return $def }
  return $a.Trim()
}
function YesNo($q, $defYes = $true) {
  $hint = 'y/N'; if ($defYes) { $hint = 'Y/n' }
  $a = Read-Host "$q ($hint)"
  if ([string]::IsNullOrWhiteSpace($a)) { return $defYes }
  return $a.Trim().ToLower().StartsWith('y')
}
function FbJson {
  $out = & firebase @args --json 2>$null | Out-String
  try { return ($out | ConvertFrom-Json) } catch { return $null }
}
function Save-Utf8($path, $text) {
  [IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false)))
}
function Set-Secret($name, $value) {
  $tmp = Join-Path $env:TEMP ("mm-" + [guid]::NewGuid().ToString('N') + '.txt')
  Save-Utf8 $tmp $value
  try {
    & firebase functions:secrets:set $name --data-file $tmp --project $Project | Out-Host
    return ($LASTEXITCODE -eq 0)
  } finally { Remove-Item $tmp -Force -ErrorAction SilentlyContinue }
}
function Get-Secret($name) {
  $v = & firebase functions:secrets:access $name --project $Project 2>$null | Out-String
  if ($LASTEXITCODE -ne 0) { return $null }
  return $v.Trim()
}
function New-Code($n) {
  $chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'.ToCharArray()
  -join (1..$n | ForEach-Object { $chars | Get-Random })
}

# ---------------------------------------------------------------- tools
Step 'Checking tools'
if (-not (Get-Command node -ErrorAction SilentlyContinue)) { Bad 'Node.js is missing. Install it from https://nodejs.org and run this again.'; exit 1 }
if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) {
  Warn 'Installing the Firebase CLI...'
  npm install -g firebase-tools | Out-Host
}
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  Bad 'The Google Cloud CLI (gcloud) is missing. It is needed for the Blaze plan.'
  Bad 'Install it with:  winget install Google.CloudSDK   then close and reopen VS Code and run this again.'
  exit 1
}
& firebase --version | Out-Host
$who = FbJson login:list
if (-not $who -or -not $who.result) { & firebase login | Out-Host }

# ---------------------------------------------------------------- project
Step 'Firebase project'
$rcPath = Join-Path $root '.firebaserc'
if (-not $Project -and (Test-Path $rcPath)) {
  try { $Project = (Get-Content $rcPath -Raw | ConvertFrom-Json).projects.default } catch { $Project = $null }
  if ($Project) {
    if (-not (YesNo "This folder already uses project '$Project'. Keep it?")) { $Project = $null }
  }
}
if (-not $Project) {
  if (YesNo 'Create a NEW Firebase project for Moments & Milestones?') {
    $suggest = 'moments-milestones-' + (Get-Random -Minimum 1000 -Maximum 9999)
    Write-Host '  Project IDs: 6-30 characters, lowercase letters, numbers and dashes.'
    $Project = Ask 'Project ID' $suggest
    & firebase projects:create $Project --display-name 'Moments and Milestones' | Out-Host
    if ($LASTEXITCODE -ne 0) {
      Warn "Google didn't allow a new project (each account can only have a limited number)."
      if (YesNo 'Use your TexNest project instead? It is already on Blaze, the same way Sidecar does.') {
        $Project = 'texnest-mutshidzi'
      } else {
        Bad 'Stopped. Delete an old project you no longer use, or run this again and type an existing project ID.'
        exit 1
      }
    }
  } else {
    $Project = Ask 'Existing project ID to use' 'texnest-mutshidzi'
  }
}
Save-Utf8 $rcPath (@{ projects = @{ default = $Project } } | ConvertTo-Json)
Ok ".firebaserc -> $Project"

# ---------------------------------------------------------------- blaze
Step 'Blaze plan (needed for the API)'
$billing = (& gcloud billing projects describe $Project --format='value(billingEnabled)' 2>$null | Out-String).Trim()
if ($billing -eq 'True') {
  Ok 'Already on Blaze.'
} else {
  $accounts = @()
  foreach ($line in @(& gcloud billing accounts list --filter='open=true' --format='value(name,displayName)' 2>$null)) {
    if ([string]::IsNullOrWhiteSpace($line)) { continue }
    $parts = $line -split "`t"
    $accounts += [pscustomobject]@{ Id = ($parts[0] -replace '^billingAccounts/', ''); Name = ($parts[1]) }
  }
  if ($accounts.Count -eq 0) {
    Bad 'No billing account found. Add one at https://console.cloud.google.com/billing then run this again.'
    Start-Process 'https://console.cloud.google.com/billing'
    exit 1
  }
  $linked = $null
  while (-not $linked) {
    for ($i = 0; $i -lt $accounts.Count; $i++) { Write-Host ("  [{0}] {1}  {2}" -f ($i + 1), $accounts[$i].Id, $accounts[$i].Name) }
    $pick = Read-Host 'Which billing account? (number, or q to stop)'
    if ($pick -eq 'q') { Bad 'Stopped. The project needs Blaze for the API.'; exit 1 }
    $n = 0
    if (-not [int]::TryParse($pick, [ref]$n) -or $n -lt 1 -or $n -gt $accounts.Count) { Warn 'Type one of the numbers.'; continue }
    $acct = $accounts[$n - 1]
    $out = & gcloud billing projects link $Project --billing-account=$($acct.Id) 2>&1 | Out-String
    if ($LASTEXITCODE -eq 0) { $linked = $acct; Ok "$Project is now on Blaze ($($acct.Name))." }
    elseif ($out -match 'quota') { Warn 'That billing account is full (Google limits how many projects can use one). Pick another one.' }
    else { Bad $out.Trim() }
  }
  # Spending alert. Budget currency has to match the billing account's currency.
  $made = $false
  foreach ($amount in @('200ZAR', '12USD')) {
    & gcloud billing budgets create --billing-account=$($linked.Id) --display-name='Moments and Milestones' `
      --budget-amount=$amount --filter-projects="projects/$Project" `
      --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0 2>$null | Out-Null
    if ($LASTEXITCODE -eq 0) { $made = $true; Ok "Spending alert set at $amount a month (emails at 50%, 90% and 100%)."; break }
  }
  if (-not $made) { Warn 'Could not add the spending alert. Add it at https://console.cloud.google.com/billing/budgets (pick this project, R200).' }
}

# ---------------------------------------------------------------- APIs + database
Step 'Switching on the Google services it needs (can take a minute)'
& gcloud services enable firestore.googleapis.com secretmanager.googleapis.com cloudfunctions.googleapis.com `
  cloudbuild.googleapis.com artifactregistry.googleapis.com run.googleapis.com eventarc.googleapis.com `
  firebasehosting.googleapis.com --project $Project | Out-Host

Step 'Firestore database'
$dbOk = $false
for ($try = 1; $try -le 3 -and -not $dbOk; $try++) {
  $out = & firebase firestore:databases:create '(default)' --location africa-south1 --project $Project 2>&1 | Out-String
  if ($LASTEXITCODE -eq 0) { $dbOk = $true; Ok 'Database created in Johannesburg (africa-south1).' }
  elseif ($out -match 'already exists|ALREADY_EXISTS') { $dbOk = $true; Ok 'Database already exists.' }
  else {
    Warn "Not ready yet (try $try of 3). Waiting 60 seconds..."
    Write-Host $out.Trim() -ForegroundColor DarkGray
    Start-Sleep -Seconds 60
  }
}
if (-not $dbOk) { Bad "Couldn't create the database. Wait a few minutes and run this script again."; exit 1 }

# ---------------------------------------------------------------- web address
Step 'Web address'
$fbPath = Join-Path $root 'firebase.json'
$fb = Get-Content $fbPath -Raw | ConvertFrom-Json
$existing = @()
$list = FbJson hosting:sites:list --project $Project
if ($list -and $list.result -and $list.result.sites) { $existing = @($list.result.sites | ForEach-Object { ($_.name -split '/')[-1] }) }
if (-not $Site -and $fb.hosting.site -and $fb.hosting.site -ne 'SITE_ID' -and ($existing -contains $fb.hosting.site)) { $Site = $fb.hosting.site }
if (-not $Site) {
  $want = 'momentsandmilestones'
  if ($existing -contains $want) { $Site = $want }
  for ($try = 1; -not $Site -and $try -le 4; $try++) {
    $want = (Ask 'Site name, becomes https://<name>.web.app' $want).ToLower()
    if ($want -notmatch '^[a-z0-9][a-z0-9-]{4,28}[a-z0-9]$') { Warn 'Use 6-30 lowercase letters, numbers or dashes (not just y/n).'; $want = 'momentsandmilestones'; continue }
    & firebase hosting:sites:create $want --project $Project | Out-Host
    if ($LASTEXITCODE -eq 0) { $Site = $want }
    else { Warn 'That name is taken. Try another one.'; $want = "momentsandmilestones-$try" }
  }
}
if (-not $Site) { Bad 'No web address. Run this again and pick a different name.'; exit 1 }
$fb.hosting.site = $Site
Save-Utf8 $fbPath ($fb | ConvertTo-Json -Depth 20)
Ok "https://$Site.web.app"

# ---------------------------------------------------------------- settings + secrets
Step 'Email and admin settings'
$local = @{}
$envFile = Join-Path $root 'backend\.env'
if (Test-Path $envFile) {
  foreach ($l in Get-Content $envFile) {
    if ($l -match '^\s*([A-Z_]+)\s*=\s*(.*)\s*$') { $local[$matches[1]] = $matches[2].Trim().Trim('"') }
  }
}
$cfg = [ordered]@{
  FRONTEND_URL = "https://$Domain,https://www.$Domain,https://$Site.web.app,https://$Site.firebaseapp.com"
  MM_COLLECTION_PREFIX = 'mm_'
}
$emailPass = $null
$fnEnv = Join-Path $root 'functions\.env'
$haveOld = Test-Path $fnEnv
if ($local['EMAIL_USER'] -and $local['EMAIL_PASS'] -and (YesNo "Use the email settings from backend\.env ($($local['EMAIL_USER']))?")) {
  foreach ($k in 'EMAIL_SERVICE', 'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'EMAIL_USER', 'ADMIN_EMAIL') { if ($local[$k]) { $cfg[$k] = $local[$k] } }
  $emailPass = $local['EMAIL_PASS']
} elseif ($haveOld -and -not (YesNo 'Change the email settings?' $false)) {
  foreach ($l in Get-Content $fnEnv) {
    if ($l -match '^\s*([A-Z_]+)\s*=\s*(.*)\s*$' -and $matches[1] -notin @('FRONTEND_URL', 'MM_COLLECTION_PREFIX')) { $cfg[$matches[1]] = $matches[2] }
  }
} elseif (YesNo 'Send emails for new enquiries? (needs a Gmail address and a Gmail App Password)' $false) {
  Write-Host '  Make an App Password at https://myaccount.google.com/apppasswords (needs 2-Step Verification).'
  $cfg['EMAIL_SERVICE'] = 'gmail'
  $cfg['EMAIL_USER'] = Ask 'Gmail address that sends the emails' 'tshidzi02@gmail.com'
  $sec = Read-Host 'Gmail App Password (hidden)' -AsSecureString
  $emailPass = [Runtime.InteropServices.Marshal]::PtrToStringAuto([Runtime.InteropServices.Marshal]::SecureStringToBSTR($sec)) -replace '\s', ''
  $cfg['ADMIN_EMAIL'] = Ask 'Where should new-enquiry alerts go' $cfg['EMAIL_USER']
} else {
  Warn 'No emails for now. Enquiries are still saved; run this script again to add email later.'
}
$lines = foreach ($k in $cfg.Keys) { "$k=$($cfg[$k])" }
Save-Utf8 $fnEnv (($lines -join "`n") + "`n")
Ok 'functions\.env written (no passwords in it).'

$adminKey = Get-Secret 'MM_ADMIN_KEY'
if ($adminKey) { Ok 'Admin key already set (kept).' }
else {
  $adminKey = (New-Code 6) + '-' + (New-Code 6) + '-' + (New-Code 6)
  if (-not (Set-Secret 'MM_ADMIN_KEY' $adminKey)) { Bad "Couldn't save the admin key."; exit 1 }
}
if ($emailPass) {
  if (-not (Set-Secret 'MM_EMAIL_PASS' $emailPass)) { Bad "Couldn't save the email password."; exit 1 }
} elseif (-not (Get-Secret 'MM_EMAIL_PASS')) {
  if (-not (Set-Secret 'MM_EMAIL_PASS' 'none')) { Bad "Couldn't create the email secret."; exit 1 }
}

# ---------------------------------------------------------------- deploy
Step 'Building and deploying (the first time takes 5-10 minutes)'
& (Join-Path $root 'update.ps1')
if ($LASTEXITCODE -ne 0) { Bad 'Deploy failed - see the messages above. Fix, then run .\update.ps1'; exit 1 }

Step 'Checking the API'
$healthy = $false
for ($i = 0; $i -lt 6 -and -not $healthy; $i++) {
  try { $h = Invoke-RestMethod "https://$Site.web.app/api/health" -TimeoutSec 30; if ($h.status -eq 'ok') { $healthy = $true } } catch { Start-Sleep -Seconds 10 }
}
if ($healthy) { Ok 'API is answering.' } else { Warn "The API didn't answer yet. Open https://$Site.web.app/api/health in a minute." }

# ---------------------------------------------------------------- domain
if (-not $SkipDomain -and (YesNo "Connect $Domain to the new site now?")) {
  & (Join-Path $PSScriptRoot 'connect-domain.ps1') -Domain $Domain -Project $Project -Site $Site
}

Step 'Moments & Milestones is live'
Write-Host "  Site:       https://$Site.web.app" -ForegroundColor Green
Write-Host "  Domain:     https://$Domain  (once the DNS change has gone through)" -ForegroundColor Green
Write-Host "  Admin key:  $adminKey" -ForegroundColor Green
Write-Host ''
Write-Host '  See enquiries:      .\scripts\show-enquiries.ps1'
Write-Host '  Redeploy changes:   .\update.ps1   (or type update)'
Write-Host '  Check the domain:   .\scripts\connect-domain.ps1 -Check'
exit 0
