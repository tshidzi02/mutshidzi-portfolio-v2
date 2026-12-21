# Redeploy Moments & Milestones (website + API) to Firebase.
# Run from this folder:  .\update.ps1     (or just type: update)
# First time? Run .\scripts\setup-firebase.ps1 instead - it calls this at the end.

$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot
Set-Location $root

function Step($t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Fail($t) { Write-Host "  $t" -ForegroundColor Red; exit 1 }
function Needs-Install($dir) {
  $lock = Join-Path $dir 'node_modules\.package-lock.json'
  if (-not (Test-Path $lock)) { return $true }
  return ((Get-Item (Join-Path $dir 'package.json')).LastWriteTime -gt (Get-Item $lock).LastWriteTime)
}

try { $project = (Get-Content (Join-Path $root '.firebaserc') -Raw | ConvertFrom-Json).projects.default } catch { $project = $null }
try { $site = (Get-Content (Join-Path $root 'firebase.json') -Raw | ConvertFrom-Json).hosting.site } catch { $site = $null }
if (-not $project -or -not $site -or $site -eq 'SITE_ID') { Fail 'Not set up yet. Run .\scripts\setup-firebase.ps1 first.' }

Step 'Copying the API code into functions\app'
$app = Join-Path $root 'functions\app'
if (Test-Path $app) { Remove-Item $app -Recurse -Force }
New-Item -ItemType Directory -Path $app | Out-Null
Copy-Item (Join-Path $root 'backend\app.js') $app
foreach ($d in 'db', 'routes', 'middleware') { Copy-Item (Join-Path $root "backend\$d") $app -Recurse }
Remove-Item (Join-Path $app 'db\data') -Recurse -Force -ErrorAction SilentlyContinue

Step 'API packages'
Push-Location (Join-Path $root 'functions')
if (Needs-Install (Get-Location).Path) { npm install --no-audit --no-fund | Out-Host; $ok = ($LASTEXITCODE -eq 0) } else { Write-Host '  up to date'; $ok = $true }
Pop-Location
if (-not $ok) { Fail 'npm install failed in functions.' }

Step 'Building the website'
Push-Location (Join-Path $root 'frontend')
if (Needs-Install (Get-Location).Path) { npm install --no-audit --no-fund | Out-Host }
$env:CI = 'false'
npm run build | Out-Host
$ok = ($LASTEXITCODE -eq 0)
Remove-Item Env:CI -ErrorAction SilentlyContinue
Pop-Location
if (-not $ok) { Fail 'The website build failed - see the error above.' }

Step "Deploying to $project"
$env:FUNCTIONS_DISCOVERY_TIMEOUT = '60'
firebase deploy --only 'functions:mm,hosting' --project $project | Out-Host
if ($LASTEXITCODE -ne 0) { Fail 'firebase deploy failed - see the error above.' }

Write-Host ''
Write-Host "Live at https://$site.web.app" -ForegroundColor Green
exit 0
