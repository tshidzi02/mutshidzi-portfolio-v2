# Deploys ALL your Firebase projects (front end + back end) in one go.
#
#   .\scripts\deploy-all.ps1                 -> every project in deploy-projects.csv
#   .\scripts\deploy-all.ps1 -Only texnest   -> just one (or several: -Only texnest,giftly)
#   deployall                                -> same as the first one, from any folder
#                                               (after running scripts\install-commands.ps1)
#
# For each project it:
#   1. uses the project's own update.ps1 if it has one (so special steps like
#      TexNest's Cloud Run compiler still happen), otherwise
#   2. installs packages if needed, builds the front end, installs Cloud Functions
#      packages, then runs `firebase deploy` (hosting + functions + rules)
# One project failing doesn't stop the others. A summary prints at the end and
# full logs are saved in scripts\deploy-logs\.
param(
  [string[]]$Only,
  [string]$List = (Join-Path $PSScriptRoot 'deploy-projects.csv')
)

$ErrorActionPreference = 'Continue'
$logDir = Join-Path $PSScriptRoot 'deploy-logs'
New-Item -ItemType Directory -Path $logDir -Force | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm'

function Step($msg) { Write-Host ""; Write-Host ("=" * 70) -ForegroundColor DarkGray; Write-Host "==> $msg" -ForegroundColor Cyan }

function Run-Script($file, $dir) {
  # runs in this same window (so questions and colours work) and returns the exit code
  $p = Start-Process (Get-Shell) -ArgumentList '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', "`"$file`"" `
    -WorkingDirectory $dir -NoNewWindow -PassThru
  $null = $p.Handle      # needed so ExitCode is filled in reliably
  $p.WaitForExit()
  return $p.ExitCode
}

function Get-Shell {
  if (Get-Command pwsh -ErrorAction SilentlyContinue) { return 'pwsh' }
  return 'powershell'
}

function Needs-Install($dir) {
  $pkg = Join-Path $dir 'package.json'
  $lock = Join-Path $dir 'node_modules\.package-lock.json'
  if (-not (Test-Path (Join-Path $dir 'node_modules'))) { return $true }
  if (-not (Test-Path $lock)) { return $false }
  return (Get-Item $pkg).LastWriteTime -gt (Get-Item $lock).LastWriteTime
}

function Has-BuildScript($dir) {
  $pkg = Join-Path $dir 'package.json'
  if (-not (Test-Path $pkg)) { return $false }
  try { return [bool]((Get-Content $pkg -Raw | ConvertFrom-Json).scripts.build) } catch { return $false }
}

function Resolve-ProjectDir($dir) {
  if ((Test-Path (Join-Path $dir 'firebase.json')) -or (Test-Path (Join-Path $dir 'update.ps1'))) { return $dir }
  # look one or two folders down (e.g. mutshidzi-portfolio\mutshidzi-portfolio)
  $found = Get-ChildItem $dir -Recurse -Depth 2 -Filter firebase.json -File -ErrorAction SilentlyContinue |
    Where-Object { $_.FullName -notmatch '\\node_modules\\' } | Select-Object -First 1
  if ($found) {
    Write-Host "  found the project inside: $($found.DirectoryName)" -ForegroundColor DarkGray
    return $found.DirectoryName
  }
  return $dir
}

function Show-Errors($log) {
  if (-not (Test-Path $log)) { return }
  $lines = Get-Content $log
  $err = $lines | Select-String -Pattern 'error|Error|ERR!|failed|Failed|denied|Blaze|billing' | Select-Object -Last 12
  if (-not $err) { $err = $lines | Select-Object -Last 12 }
  Write-Host "  ---- what went wrong (full log: $log) ----" -ForegroundColor Yellow
  $err | ForEach-Object { Write-Host "  $_" -ForegroundColor Yellow }
}

function Deploy-Generic($dir, $log) {
  # front end: the first folder with a package.json that has a "build" script
  foreach ($sub in '.', 'web', 'frontend', 'client', 'app') {
    $d = Join-Path $dir $sub
    if (Has-BuildScript $d) {
      Push-Location $d
      try {
        if (Needs-Install $d) { Write-Host "  installing packages in $sub"; npm install 2>&1 | Tee-Object -FilePath $log -Append | Out-Null }
        Write-Host "  building front end ($sub)"
        npm run build 2>&1 | Tee-Object -FilePath $log -Append | Out-Null
        if ($LASTEXITCODE -ne 0) { return 'build failed' }
      } finally { Pop-Location }
      break
    }
  }
  # back end: Cloud Functions packages
  foreach ($sub in 'functions', 'backend\functions') {
    $f = Join-Path $dir $sub
    if (Test-Path (Join-Path $f 'package.json')) {
      if (Needs-Install $f) {
        Write-Host "  installing Cloud Functions packages ($sub)"
        Push-Location $f; npm install 2>&1 | Tee-Object -FilePath $log -Append | Out-Null; Pop-Location
      }
    }
  }
  Push-Location $dir
  try {
    Write-Host "  firebase deploy (this can take a few minutes)"
    # --non-interactive: if Firebase wants to DELETE something it stops instead of guessing
    $out = firebase deploy --non-interactive 2>&1 | Tee-Object -FilePath $log -Append
    $code = $LASTEXITCODE
    $script:lastUrl = ($out | Select-String -Pattern 'Hosting URL: (\S+)' | ForEach-Object { $_.Matches[0].Groups[1].Value }) -join ' '
    if ($code -ne 0) {
      if (($out | Out-String) -match 'Blaze|billing|pay-as-you-go') { return 'needs Blaze plan' }
      return 'deploy failed'
    }
    return 'done'
  } finally { Pop-Location }
}

# ---------- checks ----------
if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) { Write-Host "Install the Firebase CLI first: npm install -g firebase-tools" -ForegroundColor Red; exit 1 }
if (-not (Test-Path $List)) { Write-Host "Can't find $List" -ForegroundColor Red; exit 1 }
firebase login:list 2>$null | Out-Null

$rows = Import-Csv $List | Where-Object { $_.name -and $_.enabled -ne 'no' }
# relative paths in the CSV are relative to this scripts folder
foreach ($r in $rows) {
  if ($r.path -and -not [IO.Path]::IsPathRooted($r.path)) {
    $r.path = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot $r.path))
  }
}
if ($Only) { $rows = $rows | Where-Object { $Only -contains $_.name } }
if (-not $rows) { Write-Host "Nothing to deploy - fill in the path column in $List" -ForegroundColor Yellow; exit 1 }

$results = @()
$start = Get-Date
foreach ($row in $rows) {
  $script:lastUrl = ''
  $log = Join-Path $logDir "$($row.name)_$stamp.log"
  Step "$($row.name)"
  $t0 = Get-Date
  $status = ''

  $cmd = "$($row.command)".Trim()
  if ($cmd -in 'yes', 'no', 'y', 'n') { $cmd = '' }   # a yes/no typed in the wrong column
  if ($row.path -and (Test-Path $row.path)) { $row.path = Resolve-ProjectDir $row.path }
  $setup = ''
  if ($row.path) { $setup = Join-Path $row.path 'scripts\setup-firebase.ps1' }

  if (-not $row.path -or -not (Test-Path $row.path)) {
    $status = 'skipped - no folder'
  } elseif ((Test-Path (Join-Path $row.path 'update.ps1')) -and -not (Test-Path (Join-Path $row.path '.firebaserc')) -and (Test-Path $setup)) {
    Write-Host "  not set up on Firebase yet - running its setup first (answer the questions)" -ForegroundColor Yellow
    Get-ChildItem $row.path -Filter *.ps1 -Recurse -Depth 1 -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue
    $code = Run-Script $setup $row.path
    $status = if ($code -eq 0) { 'done (first-time setup)' } else { 'setup failed (see output above)' }
  } elseif ($cmd) {
    Push-Location $row.path
    Write-Host "  running: $cmd"
    & (Get-Shell) -NoProfile -ExecutionPolicy Bypass -Command $cmd
    $status = if ($LASTEXITCODE -eq 0) { 'done' } else { 'failed (see output above)' }
    Pop-Location
  } elseif (Test-Path (Join-Path $row.path 'update.ps1')) {
    Write-Host "  using this project's own update.ps1"
    Get-ChildItem $row.path -Filter *.ps1 -Recurse -Depth 1 -ErrorAction SilentlyContinue | Unblock-File -ErrorAction SilentlyContinue
    $code = Run-Script (Join-Path $row.path 'update.ps1') $row.path
    $status = if ($code -eq 0) { 'done' } else { 'failed (see output above)' }
  } elseif (Test-Path (Join-Path $row.path 'firebase.json')) {
    $status = Deploy-Generic $row.path $log
    if ($status -ne 'done') { Show-Errors $log }
    if ($status -eq 'needs Blaze plan') {
      Write-Host "  Fix: .\scripts\firebase-blaze.ps1  (switches this project to Blaze from the terminal)" -ForegroundColor Yellow
    }
  } else {
    $status = 'skipped - not on Firebase yet (no firebase.json)'
  }

  $url = $script:lastUrl
  if (-not $url -and (Test-Path (Join-Path $row.path '.firebaserc'))) {
    try { $url = 'https://' + ((Get-Content (Join-Path $row.path '.firebaserc') -Raw | ConvertFrom-Json).projects.default) + '.web.app' } catch { }
  }
  $mins = [math]::Round(((Get-Date) - $t0).TotalMinutes, 1)
  $color = if ($status -like 'done*') { 'Green' } elseif ($status -like 'skipped*') { 'Yellow' } else { 'Red' }
  Write-Host "  -> $status ($mins min)" -ForegroundColor $color
  $results += [pscustomobject]@{ project = $row.name; status = $status; minutes = $mins; url = $url }
}

Step "Summary (total $([math]::Round(((Get-Date) - $start).TotalMinutes, 1)) min)"
$results | Format-Table project, status, minutes, url -AutoSize
$failed = @($results | Where-Object { $_.status -notlike 'done*' -and $_.status -notlike 'skipped*' })
if ($failed.Count) {
  Write-Host "Logs for failed projects are in $logDir" -ForegroundColor Yellow
  Write-Host "Re-run just those with:  .\scripts\deploy-all.ps1 -Only $((($failed | ForEach-Object project) -join ','))" -ForegroundColor Yellow
}
