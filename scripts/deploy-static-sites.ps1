# Put CodeTeach, the UNISA Study Tracker and React Task Manager on Firebase.
#
# Run from your portfolio folder:   .\scripts\deploy-static-sites.ps1
#                                   .\scripts\deploy-static-sites.ps1 -Only codeteach
#
# Each one is cloned from your GitHub into C:\dev\sites (outside OneDrive,
# so builds are fast) and gets its own address inside your portfolio's
# Firebase project, e.g. https://codeteach-mutshidzi.web.app
# No Blaze plan needed: these are plain websites.
# Each clone also gets an update.ps1, and is added to deploy-projects.csv,
# so `deployall` redeploys them with everything else.

param([string[]]$Only, [string]$WorkDir = 'C:\dev\sites')

$ErrorActionPreference = 'Continue'
$portfolio = Split-Path $PSScriptRoot -Parent

function Step($t) { Write-Host ''; Write-Host "==> $t" -ForegroundColor Cyan }
function Ok($t)   { Write-Host "  $t" -ForegroundColor Green }
function Warn($t) { Write-Host "  $t" -ForegroundColor Yellow }
function Save-Utf8($path, $text) { [IO.File]::WriteAllText($path, $text, (New-Object System.Text.UTF8Encoding($false))) }
function FbJson { $o = & firebase @args --json 2>$null | Out-String; try { $o | ConvertFrom-Json } catch { $null } }

. (Join-Path $PSScriptRoot 'csv-rows.ps1')

try { $project = (Get-Content (Join-Path $portfolio '.firebaserc') -Raw | ConvertFrom-Json).projects.default } catch { $project = $null }
if (-not $project) { Write-Host "Couldn't find your portfolio's Firebase project (.firebaserc). Run this from the portfolio folder." -ForegroundColor Red; exit 1 }

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Warn 'Installing Git...'
  winget install --id Git.Git -e --silent --accept-source-agreements --accept-package-agreements | Out-Host
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (-not (Get-Command git -ErrorAction SilentlyContinue)) { Write-Host 'Git installed. Close and reopen VS Code, then run this again.' -ForegroundColor Yellow; exit 1 }
}

$apps = @(
  [pscustomobject]@{ Name = 'codeteach';          Repo = 'codeteach';          Site = 'codeteach-mutshidzi';     Public = '.';      Build = $false; Spa = $false },
  [pscustomobject]@{ Name = 'unisa-tracker';      Repo = 'unisa-tracker';      Site = 'unisa-tracker-mutshidzi'; Public = 'public'; Build = $false; Spa = $true  },
  [pscustomobject]@{ Name = 'react-task-manager'; Repo = 'React-Task-Manager'; Site = 'task-manager-mutshidzi';  Public = 'dist';   Build = $true;  Spa = $true  }
)
if ($Only) { $apps = @($apps | Where-Object { $Only -contains $_.Name }) }

New-Item -ItemType Directory -Force -Path $WorkDir | Out-Null
$existingSites = @()
$list = FbJson hosting:sites:list --project $project
if ($list -and $list.result -and $list.result.sites) { $existingSites = @($list.result.sites | ForEach-Object { ($_.name -split '/')[-1] }) }

$results = @()
foreach ($a in $apps) {
  Step $a.Name
  $dir = Join-Path $WorkDir $a.Name
  $status = 'failed'; $url = ''

  # 1. get the code
  if (Test-Path (Join-Path $dir '.git')) {
    git -C $dir pull --ff-only | Out-Host
  } else {
    git clone "https://github.com/tshidzi02/$($a.Repo).git" $dir | Out-Host
    if ($LASTEXITCODE -ne 0) { $results += [pscustomobject]@{ Project = $a.Name; Status = 'clone failed'; Url = '' }; continue }
  }

  # 2. pick / create the web address (reuse the one from an earlier run)
  $site = $null
  $fbPath = Join-Path $dir 'firebase.json'
  if (Test-Path $fbPath) { try { $site = (Get-Content $fbPath -Raw | ConvertFrom-Json).hosting.site } catch {} }
  if (-not $site) {
    foreach ($candidate in @($a.Site, "$($a.Site)-2026", "$($a.Site)-za")) {
      if ($existingSites -contains $candidate) { $site = $candidate; break }
      & firebase hosting:sites:create $candidate --project $project 2>&1 | Out-Host
      if ($LASTEXITCODE -eq 0) { $site = $candidate; break }
      Warn "$candidate is taken, trying another name..."
    }
  }
  if (-not $site) { $results += [pscustomobject]@{ Project = $a.Name; Status = 'no site name'; Url = '' }; continue }

  # 3. Firebase files for this site (kept out of the GitHub repo)
  $hosting = [ordered]@{
    site   = $site
    public = $a.Public
    ignore = @('firebase.json', 'update.ps1', '**/.*', '**/node_modules/**', '*.md', '*.zip', '*.pdf', '*.txt', '*.py')
  }
  if ($a.Spa) { $hosting.rewrites = @(@{ source = '**'; destination = '/index.html' }) }
  Save-Utf8 $fbPath ((@{ hosting = $hosting }) | ConvertTo-Json -Depth 10)
  Save-Utf8 (Join-Path $dir '.firebaserc') (@{ projects = @{ default = $project } } | ConvertTo-Json)

  $buildBlock = ''
  if ($a.Build) {
    $buildBlock = @'
$lock = Join-Path $PSScriptRoot 'node_modules\.package-lock.json'
if (-not (Test-Path $lock) -or (Get-Item (Join-Path $PSScriptRoot 'package.json')).LastWriteTime -gt (Get-Item $lock).LastWriteTime) {
  npm install --no-audit --no-fund | Out-Host
}
npm run build | Out-Host
if ($LASTEXITCODE -ne 0) { Write-Host 'Build failed.' -ForegroundColor Red; exit 1 }
'@
  }
  $update = @"
# Redeploy this site to Firebase (made by deploy-static-sites.ps1)
Push-Location `$PSScriptRoot
try {
git pull --ff-only 2>`$null | Out-Host
$buildBlock
firebase deploy --only hosting --project $project | Out-Host
if (`$LASTEXITCODE -ne 0) { exit 1 }
Write-Host 'Live at https://$site.web.app' -ForegroundColor Green
exit 0
} finally { Pop-Location }
"@
  Save-Utf8 (Join-Path $dir 'update.ps1') $update

  $exclude = Join-Path $dir '.git\info\exclude'
  $have = ''; if (Test-Path $exclude) { $have = Get-Content $exclude -Raw }
  foreach ($pat in 'firebase.json', '.firebaserc', 'update.ps1', '.firebase/', 'firebase-debug.log') {
    if ($have -notmatch [regex]::Escape($pat)) { Add-Content -Path $exclude -Value $pat }
  }

  # 4. build + deploy
  & (Join-Path $dir 'update.ps1')
  if ($LASTEXITCODE -eq 0) { $status = 'done'; $url = "https://$site.web.app" }
  else { $status = 'deploy failed' }

  Set-DeployRow -Name $a.Name -Path $dir
  $results += [pscustomobject]@{ Project = $a.Name; Status = $status; Url = $url }
}

Step 'Websites summary'
$results | Format-Table -AutoSize | Out-Host
if ($results | Where-Object { $_.Project -eq 'unisa-tracker' }) {
  Write-Host '  Note: the tracker works like it did on Vercel. Its "upload HTML" importer needs a server, which it never had there either.' -ForegroundColor DarkGray
}
exit 0
