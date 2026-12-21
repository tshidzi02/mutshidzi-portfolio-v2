# Finish everything (part 2): GitHub + portfolio update, in one go.
#
# Run from your portfolio folder:   .\scripts\finish-github.ps1
#
#   1. Fills in scripts\github-projects.csv with every project's folder
#   2. Pushes each project to GitHub (scans for keys/passwords first;
#      a project with a key in it is STOPPED, not uploaded)
#   3. Adds the GitHub links to the project cards in src\data\portfolio.js
#   4. Redeploys the portfolio
#   5. Pushes the portfolio's own code to GitHub too
#
# Safe to run again: projects already on GitHub just get the latest changes.

$ErrorActionPreference = 'Continue'
$portfolio = Split-Path $PSScriptRoot -Parent
Set-Location $portfolio

function Step($t) { Write-Host ''; Write-Host ('=' * 70); Write-Host "==> $t" -ForegroundColor Cyan }
function Warn($t) { Write-Host "  $t" -ForegroundColor Yellow }

# ------------------------------------------------------------------ 1
Step '1/5  Project list for GitHub'

# where each project lives: read from deploy-projects.csv (what deployall uses)
$paths = @{}
$deployCsv = Join-Path $PSScriptRoot 'deploy-projects.csv'
if (Test-Path $deployCsv) {
  foreach ($row in (Import-Csv $deployCsv)) { if ($row.name -and $row.path) { $paths[$row.name] = $row.path.Trim().Trim('"') } }
}
# a project unzipped inside a folder of the same name: use the inner folder
function Resolve-Inner($p) {
  if (-not $p -or -not (Test-Path $p)) { return $p }
  $inner = Join-Path $p (Split-Path $p -Leaf)
  if ((Test-Path (Join-Path $inner 'package.json')) -or (Test-Path (Join-Path $inner '.git'))) { return $inner }
  return $p
}

# repo name on GitHub, folder (from deploy-projects.csv), visibility, description
$plan = @(
  @('mutshidzi-portfolio-v2', '__self__',              'public', 'Personal portfolio - React, Vite, Tailwind and Firebase (Firestore, Auth, Hosting)'),
  @('texnest',                'texnest',               'public', 'Overleaf-style LaTeX editor - React, TypeScript, CodeMirror 6, Firebase, Cloud Run'),
  @('FrontendJobs',           'frontendjobs',          'public', 'AI job search and CV generation SaaS - React, Flask, PostgreSQL, GPT-4o'),
  @('exam-2026',              'exam-2026',             'public', 'AI study system for 8 CS and maths modules - React, TypeScript, OpenAI'),
  @('audiobook-maker',        'audiobook-maker',       'public', 'Books to multi-voice audiobooks - React, Firebase, ElevenLabs, Claude'),
  @('sidecar',                'sidecar',               'public', 'AI interview practice coach - Web Speech API, Claude, Cloud Functions'),
  @('family-trip-app',        'family-trip-planner',   'public', 'Collaborative trip planner with AI itinerary optimiser - React, Firebase Functions'),
  @('giftly',                 'giftly',                'public', 'Gift registry with fair-share claiming - React, Firebase Functions, Firestore'),
  @('moments-and-milestones', 'moments-and-milestones','public', 'Events business website - React, Express on Cloud Functions, Firestore')
)

$csvOut = Join-Path $PSScriptRoot 'github-projects.csv'
if (Test-Path $csvOut) { Copy-Item $csvOut "$csvOut.bak" -Force }
$rows = foreach ($p in $plan) {
  $folder = if ($p[1] -eq '__self__') { $portfolio } else { Resolve-Inner $paths[$p[1]] }
  if (-not $folder -or -not (Test-Path $folder)) { Warn "$($p[0]): folder not found ($folder) - it will be skipped"; $folder = '' }
  [pscustomobject]@{ name = $p[0]; path = $folder; visibility = $p[2]; description = $p[3] }
}
$rows | Export-Csv $csvOut -NoTypeInformation -Encoding utf8
$rows | Format-Table name, path -AutoSize | Out-Host
Write-Host '  (CodeTeach, UNISA Tracker, React Task Manager, SEIR and the algorithms library are already on GitHub.)' -ForegroundColor DarkGray

# ------------------------------------------------------------------ 2
Step '2/5  Pushing to GitHub (each project is scanned for keys first)'
& (Join-Path $PSScriptRoot 'publish-to-github.ps1') -List $csvOut
$results = Join-Path $PSScriptRoot 'github-results.csv'
$allResults = Join-Path $PSScriptRoot 'github-results-all.csv'
if (Test-Path $results) { Copy-Item $results $allResults -Force }

# ------------------------------------------------------------------ 3
Step '3/5  Adding the GitHub links to your portfolio'
node (Join-Path $PSScriptRoot 'add-github-links.mjs') | Out-Host

# ------------------------------------------------------------------ 4
Step '4/5  Deploying the portfolio'
& (Join-Path $portfolio 'update.ps1')
$deployOk = ($LASTEXITCODE -eq 0)
Set-Location $portfolio

# ------------------------------------------------------------------ 5
Step '5/5  Saving the updated portfolio code to GitHub'
& (Join-Path $PSScriptRoot 'publish-to-github.ps1') -Path $portfolio -Name 'mutshidzi-portfolio-v2' -Description $plan[0][3] | Out-Null
Set-Location $portfolio

# ------------------------------------------------------------------ summary
Step 'Summary'
if (Test-Path $allResults) {
  Import-Csv $allResults | Format-Table name, status, url, note -AutoSize -Wrap | Out-Host
}
if ($deployOk) { Write-Host '  Portfolio redeployed with the new links.' -ForegroundColor Green }
else { Write-Host '  The portfolio deploy failed - see above, then run .\update.ps1' -ForegroundColor Red }
Write-Host ''
Write-Host '  BLOCKED = a key or password was found in that project, so it was NOT uploaded.'
Write-Host '  Send me a screenshot of the red lines and I will show you how to move it into .env.'
Write-Host '  After fixing, just run .\scripts\finish-github.ps1 again.'
exit 0
