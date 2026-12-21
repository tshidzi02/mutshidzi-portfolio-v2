# One-click updater: installs the newest portfolio zip from your Downloads folder
# into this project, backs up anything it replaces, then restarts the site.
# Double-click Update_Portfolio.bat to run it.

$ErrorActionPreference = 'Stop'

# SHA-256 of a file, using .NET directly (the built-in hash cmdlet is missing on some setups)
function Get-Sha([string]$path) {
  $sha = [System.Security.Cryptography.SHA256]::Create()
  $fs = [System.IO.File]::OpenRead((Resolve-Path $path).ProviderPath)
  try { return [BitConverter]::ToString($sha.ComputeHash($fs)) } finally { $fs.Dispose(); $sha.Dispose() }
}

$project = $PSScriptRoot
Set-Location $project

# files and folders that are yours and must never be overwritten
$keep = @('.env.local', '.env', '.firebaserc', 'node_modules', 'backups', '.git', '.firebase', 'dist')

$downloads = Join-Path $env:USERPROFILE 'Downloads'
$zip = Get-ChildItem $downloads -Filter '*portfolio*.zip' -ErrorAction SilentlyContinue |
  Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (-not $zip) {
  Write-Host "No *portfolio*.zip found in $downloads" -ForegroundColor Red
  exit 1
}
Write-Host "Using $($zip.Name)  ($($zip.LastWriteTime))" -ForegroundColor Cyan
Unblock-File $zip.FullName -ErrorAction SilentlyContinue

# unpack to a temp folder
$tmp = Join-Path $env:TEMP ("portfolio-update-" + [guid]::NewGuid().ToString('N'))
# (Expand-Archive is broken on some Windows PowerShell setups, so unzip with .NET,
#  and fall back to Windows' built-in tar.exe)
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
try {
  Add-Type -AssemblyName System.IO.Compression.FileSystem
  [System.IO.Compression.ZipFile]::ExtractToDirectory($zip.FullName, $tmp)
} catch {
  Write-Host "  .NET unzip failed, trying tar..." -ForegroundColor Yellow
  tar -xf $zip.FullName -C $tmp
  if ($LASTEXITCODE -ne 0) {
    Write-Host "Couldn't unzip $($zip.Name)." -ForegroundColor Red
    exit 1
  }
}
$src = $tmp
$inner = Get-ChildItem $tmp
if ($inner.Count -eq 1 -and $inner[0].PSIsContainer) { $src = $inner[0].FullName }
if (-not (Test-Path (Join-Path $src 'package.json'))) {
  Write-Host "That zip doesn't look like the portfolio project (no package.json)." -ForegroundColor Red
  Remove-Item $tmp -Recurse -Force
  exit 1
}

$oldPkgHash = ''
if (Test-Path 'package.json') { $oldPkgHash = (Get-Sha 'package.json') }

$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$backup = Join-Path $project "backups\$stamp"
$changed = 0; $added = 0

Get-ChildItem $src -Recurse -File | ForEach-Object {
  $rel = $_.FullName.Substring($src.Length).TrimStart('\', '/')
  $top = ($rel -split '[\\/]')[0]
  if ($keep -contains $top) { return }
  $dest = Join-Path $project $rel
  # your own filled-in lists are never overwritten
  if (@('scripts\deploy-projects.csv', 'scripts\github-projects.csv') -contains $rel -and (Test-Path $dest)) { return }
  if (Test-Path $dest) {
    if ((Get-Sha $dest) -eq (Get-Sha $_.FullName)) { return }
    $bk = Join-Path $backup $rel
    New-Item -ItemType Directory -Path (Split-Path -Parent $bk) -Force | Out-Null
    Copy-Item $dest $bk -Force
    $script:changed++
  } else {
    $script:added++
  }
  New-Item -ItemType Directory -Path (Split-Path -Parent $dest) -Force | Out-Null
  Copy-Item $_.FullName $dest -Force
  Unblock-File $dest -ErrorAction SilentlyContinue  # remove the 'downloaded from internet' flag
  Write-Host "  updated $rel"
}
Remove-Item $tmp -Recurse -Force
Write-Host "$changed file(s) replaced, $added new." -ForegroundColor Green
if ($changed -gt 0) { Write-Host "Old versions saved in backups\$stamp" }

# keep your admin email in the security rules (setup-firebase.ps1 put it there)
if (Test-Path '.env.local') {
  $m = Select-String -Path '.env.local' -Pattern '^VITE_ADMIN_EMAIL=(.+)$' | Select-Object -First 1
  if ($m) {
    $admin = $m.Matches[0].Groups[1].Value.Trim()
    $rules = [IO.File]::ReadAllText((Join-Path $project 'firestore.rules'))
    $rules = [regex]::Replace($rules, "request\.auth\.token\.email == '[^']*'", "request.auth.token.email == '$admin'")
    [IO.File]::WriteAllText((Join-Path $project 'firestore.rules'), $rules, (New-Object System.Text.UTF8Encoding($false)))
  }
}

# packages only if package.json changed
if (-not (Test-Path 'node_modules') -or (Get-Sha 'package.json') -ne $oldPkgHash) {
  Write-Host "==> package.json changed - installing packages" -ForegroundColor Cyan
  npm install
}

# restart the local site: stop whatever is on port 5173, open a fresh dev server
$conn = Get-NetTCPConnection -LocalPort 5173 -State Listen -ErrorAction SilentlyContinue
if ($conn) {
  $conn | Select-Object -ExpandProperty OwningProcess -Unique | ForEach-Object { Stop-Process -Id $_ -Force -ErrorAction SilentlyContinue }
  Write-Host "Stopped the old dev server."
}
Start-Process powershell -ArgumentList '-NoExit', '-ExecutionPolicy', 'Bypass', '-Command', "Set-Location '$project'; npm run dev"
Write-Host "Started the site at http://localhost:5173" -ForegroundColor Green

$answer = Read-Host "Deploy to Firebase now too? (y/N)"
if ($answer -match '^[yY]') { & (Join-Path $project 'update.ps1') }
