# Finish everything (part 1): put the remaining projects on Firebase.
#
# Run from your portfolio folder:   .\scripts\finish-everything.ps1
#
#   1. CodeTeach, UNISA Study Tracker, React Task Manager -> Firebase websites
#   2. Moments & Milestones -> Firebase website + API + database,
#      then connects momentsandmilestones.co.za
#   3. Adds them all to deploy-projects.csv, so `deployall` keeps them updated
#
# Safe to run again: anything already done is skipped or simply redeployed.
# Skip a part with -SkipSites or -SkipMoments.

param([switch]$SkipSites, [switch]$SkipMoments)

$ErrorActionPreference = 'Continue'
$portfolio = Split-Path $PSScriptRoot -Parent
Set-Location $portfolio
. (Join-Path $PSScriptRoot 'csv-rows.ps1')

function Step($t) { Write-Host ''; Write-Host ('=' * 70); Write-Host "==> $t" -ForegroundColor Cyan }
function Ok($t)   { Write-Host "  $t" -ForegroundColor Green }
function Warn($t) { Write-Host "  $t" -ForegroundColor Yellow }
function YesNo($q, $defYes = $true) {
  $hint = 'y/N'; if ($defYes) { $hint = 'Y/n' }
  $a = Read-Host "$q ($hint)"
  if ([string]::IsNullOrWhiteSpace($a)) { return $defYes }
  return $a.Trim().ToLower().StartsWith('y')
}

$summary = @()
$started = Get-Date

# Make sure every script we ship can run (Windows blocks downloaded scripts)
Get-ChildItem $PSScriptRoot -Recurse -File | Unblock-File -ErrorAction SilentlyContinue

if (-not (Get-Command firebase -ErrorAction SilentlyContinue)) { npm install -g firebase-tools | Out-Host }
& firebase login:list | Out-Host

# ------------------------------------------------------------------ 1
if (-not $SkipSites) {
  Step 'Part 1 of 2: CodeTeach, UNISA Study Tracker, React Task Manager'
  & (Join-Path $PSScriptRoot 'deploy-static-sites.ps1')
  $summary += [pscustomobject]@{ Part = 'Three websites'; Result = 'see the table above' }
}

# ------------------------------------------------------------------ 2
if (-not $SkipMoments) {
  Step 'Part 2 of 2: Moments & Milestones'

  # Find the project folder: deploy-projects.csv first, then search Documents
  $mm = $null
  $isMm = { param($p) $p -and (Test-Path (Join-Path $p 'backend\server.js')) -and (Test-Path (Join-Path $p 'frontend\src\sections\BuildYourOwn.jsx')) }
  $csv = Join-Path $PSScriptRoot 'deploy-projects.csv'
  if (Test-Path $csv) {
    foreach ($line in Get-Content $csv) {
      if ($line -match '^\s*"?moments') {
        $p = ($line -split ',')[1].Trim().Trim('"')
        if (& $isMm $p) { $mm = $p }
        elseif ($p -and (Test-Path $p)) {
          $inner = Get-ChildItem $p -Directory -ErrorAction SilentlyContinue | Where-Object { & $isMm $_.FullName } | Select-Object -First 1
          if ($inner) { $mm = $inner.FullName }
        }
      }
    }
  }
  if (-not $mm) {
    Write-Host '  Looking for the Moments & Milestones folder...'
    $found = @(Get-ChildItem "$env:USERPROFILE\OneDrive\Documents", "$env:USERPROFILE\Documents", 'C:\dev' -Recurse -Filter BuildYourOwn.jsx -ErrorAction SilentlyContinue |
      Where-Object { $_.FullName -notmatch '\\(node_modules|backups|build)\\' } |
      ForEach-Object { $_.Directory.Parent.Parent.Parent.FullName } |
      Where-Object { & $isMm $_ } | Select-Object -Unique)
    if ($found.Count -eq 1) { $mm = $found[0] }
    elseif ($found.Count -gt 1) {
      for ($i = 0; $i -lt $found.Count; $i++) { Write-Host ("  [{0}] {1}" -f ($i + 1), $found[$i]) }
      $n = Read-Host 'Which one is the real project? (number)'
      $mm = $found[[int]$n - 1]
    }
  }
  if (-not $mm) {
    $mm = (Read-Host 'Paste the path of your Moments & Milestones folder (the one with backend and frontend inside)').Trim().Trim('"')
  }
  if (-not (& $isMm $mm)) {
    Warn "That folder doesn't have backend\server.js and frontend\src. Skipping Moments & Milestones."
    $summary += [pscustomobject]@{ Part = 'Moments & Milestones'; Result = 'skipped - folder not found' }
  } else {
    Ok "Using $mm"

    # Install the Firebase kit, backing up every file it replaces
    $kit = Join-Path $PSScriptRoot 'moments-kit'
    $stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm'
    $backup = Join-Path $mm "backups\$stamp"
    $copied = 0
    Get-ChildItem $kit -Recurse -File | ForEach-Object {
      $rel = $_.FullName.Substring($kit.Length).TrimStart('\')
      $dst = Join-Path $mm $rel
      if ($rel -eq 'firebase.json' -and (Test-Path $dst)) { return }   # keep the web address chosen on an earlier run
      if (Test-Path $dst) {
        $b = Join-Path $backup $rel
        New-Item -ItemType Directory -Force -Path (Split-Path $b) | Out-Null
        Copy-Item $dst $b -Force
      }
      New-Item -ItemType Directory -Force -Path (Split-Path $dst) | Out-Null
      Copy-Item $_.FullName $dst -Force
      $copied++
    }
    Get-ChildItem $mm -Recurse -Filter *.ps1 -ErrorAction SilentlyContinue | Where-Object { $_.FullName -notmatch '\\node_modules\\' } | Unblock-File
    Ok "Installed $copied files. Anything replaced is backed up in backups\$stamp"

    Set-DeployRow -Name 'moments-and-milestones' -Path $mm

    Push-Location $mm
    & (Join-Path $mm 'scripts\setup-firebase.ps1')
    $code = $LASTEXITCODE
    Pop-Location
    if ($code -eq 0) { $summary += [pscustomobject]@{ Part = 'Moments & Milestones'; Result = 'done' } }
    else { $summary += [pscustomobject]@{ Part = 'Moments & Milestones'; Result = 'stopped - see the red message above, fix it and run this again' } }
  }
}

# ------------------------------------------------------------------ summary
Step ("Summary ({0:N1} min)" -f ((Get-Date) - $started).TotalMinutes)
$summary | Format-Table -AutoSize | Out-Host
Write-Host '  Next: upload your portfolio zip in the chat, so the final step can push everything'
Write-Host '  to GitHub and update the portfolio (remove the 3 In Progress projects, add the new links).'
exit 0
