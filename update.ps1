# Build and deploy the portfolio to Firebase.
#   .\update.ps1                 -> build + deploy site and security rules
#   .\update.ps1 -HostingOnly    -> skip the Firestore rules
#   .\update.ps1 -Message "text" -> also git commit + push with that message (if this is a git repo)
param(
  [switch]$HostingOnly,
  [string]$Message = ''
)

$ErrorActionPreference = 'Stop'

# SHA-256 of a file, using .NET directly (the built-in hash cmdlet is missing on some setups)
function Get-Sha([string]$path) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $fs = [System.IO.File]::OpenRead((Resolve-Path $path).ProviderPath)
  try { return [BitConverter]::ToString($sha.ComputeHash($fs)) } finally { $fs.Dispose(); $sha.Dispose() }
}

Set-Location $PSScriptRoot

if (-not (Test-Path '.firebaserc')) {
  Write-Host "Firebase isn't set up yet. Run .\scripts\setup-firebase.ps1 first." -ForegroundColor Red
  exit 1
}

# install packages only if package.json changed since last install
$hashFile = 'node_modules\.package-hash'
$current = (Get-Sha 'package.json')
$previous = ''
if (Test-Path $hashFile) { $previous = Get-Content $hashFile -Raw }
if (-not (Test-Path 'node_modules') -or $previous.Trim() -ne $current) {
  Write-Host "==> Installing packages" -ForegroundColor Cyan
  npm install
  if ($LASTEXITCODE -ne 0) { exit 1 }
  Set-Content -Path $hashFile -Value $current -NoNewline
}

Write-Host "==> Building" -ForegroundColor Cyan
npm run build
if ($LASTEXITCODE -ne 0) { Write-Host "Build failed - nothing was deployed." -ForegroundColor Red; exit 1 }

Write-Host "==> Deploying" -ForegroundColor Cyan
if ($HostingOnly) { firebase deploy --only hosting } else { firebase deploy --only "hosting,firestore" }
if ($LASTEXITCODE -ne 0) { Write-Host "Deploy failed." -ForegroundColor Red; exit 1 }

if ($Message -and (Test-Path '.git')) {
  Write-Host "==> Committing to git" -ForegroundColor Cyan
  git add -A
  git commit -m $Message
  git push
}

$proj = ((Get-Content '.firebaserc' -Raw) | ConvertFrom-Json).projects.default
Write-Host ""
Write-Host "Live at https://$proj.web.app" -ForegroundColor Green
