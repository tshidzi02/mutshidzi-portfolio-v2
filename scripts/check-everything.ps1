# Checks every remaining task and tells you exactly what is still left.
# Only READS things - it changes nothing.
#
# Run from your portfolio folder:   .\scripts\check-everything.ps1

$ErrorActionPreference = 'Continue'
$portfolio = Split-Path $PSScriptRoot -Parent
$rows = New-Object System.Collections.ArrayList

function Add-Row($task, $ok, $next) {
  $mark = 'TODO'; if ($ok -eq $true) { $mark = 'done' } elseif ($ok -eq 'warn') { $mark = 'check' }
  [void]$rows.Add([pscustomobject]@{ Status = $mark; Task = $task; Next = $next })
}
function Get-Code($url) {
  try {
    $r = Invoke-WebRequest $url -UseBasicParsing -TimeoutSec 25 -MaximumRedirection 5
    return [int]$r.StatusCode
  } catch {
    if ($_.Exception.Response) { return [int]$_.Exception.Response.StatusCode }
    return 0
  }
}
function Live($url) { $c = Get-Code $url; return ($c -ge 200 -and $c -lt 400) }

Write-Host 'Checking websites, domains and GitHub (takes about a minute)...' -ForegroundColor Cyan

# ---------------------------------------------------------------- websites
$sites = [ordered]@{
  'Portfolio'           = 'https://mutshidzi-portfolio-1312.web.app'
  'TexNest'             = 'https://texnest-mutshidzi.web.app'
  'Exam 2026'           = 'https://exam-2026-mutshidzi.web.app'
  'Audiobook Maker'     = 'https://my-audiobook-238a2.web.app'
  'Sidecar'             = 'https://sidecar-mutshidzi.web.app'
  'Family Trip Planner' = 'https://durbanfamilytrip.web.app'
  'Giftly'              = 'https://giftly-ae2bc.web.app'
  'CodeTeach'           = 'https://codeteach-mutshidzi.web.app'
  'UNISA Tracker'       = 'https://unisa-tracker-mutshidzi.web.app'
  'React Task Manager'  = 'https://task-manager-mutshidzi.web.app'
  'FrontendJobs (new)'  = 'https://frontendjobs-1914.web.app'
}
$down = @($sites.Keys | Where-Object { -not (Live $sites[$_]) })
if ($down.Count -eq 0) { Add-Row 'All 11 Firebase websites load' $true '' }
else { Add-Row "Websites not loading: $($down -join ', ')" $false 'Run deployall, then send me the summary table' }

# FrontendJobs demo
if (Live 'https://frontendjobs-1914.web.app/demo') { Add-Row 'FrontendJobs recruiter demo page' $true '' }
else { Add-Row 'FrontendJobs recruiter demo page' $false 'In CVPlatformV2: .\scripts\enable-demo.ps1' }

# ---------------------------------------------------------------- Moments & Milestones
$mmSite = $null
foreach ($s in 'momentsandmilestones', 'momentsandmilestones-za', 'momentsandmilestones-1') {
  if (Live "https://$s.web.app/api/health") { $mmSite = $s; break }
}
if ($mmSite) { Add-Row "Moments & Milestones site + API (https://$mmSite.web.app)" $true '' }
else { Add-Row 'Moments & Milestones site + API' $false 'Run the site-name fix block from my earlier message in the M&M folder' }

# ---------------------------------------------------------------- domains
foreach ($d in 'frontendjobs.co.za', 'momentsandmilestones.co.za') {
  $ip = @()
  try { $ip = @(Resolve-DnsName $d -Type A -ErrorAction Stop | Where-Object IPAddress | ForEach-Object IPAddress) } catch {}
  $firebase = $ip -contains '199.36.158.100'
  $https = Live "https://$d"
  if ($firebase -and $https) { Add-Row "$d on Firebase with HTTPS" $true '' }
  elseif ($firebase) { Add-Row "$d points to Firebase, HTTPS not ready yet" 'warn' 'Wait (up to 24 h). Check: .\scripts\connect-domain.ps1 -Check in that project folder' }
  else {
    $where = if ($ip) { $ip -join ', ' } else { 'nothing' }
    $how = if ($d -like 'frontendjobs*') { 'Domains.co.za > Manage DNS: A record @ -> 199.36.158.100' } else { 'In the M&M folder: .\scripts\connect-domain.ps1 and make the DNS changes it shows' }
    Add-Row "$d still points to $where" $false $how
  }
}

# ---------------------------------------------------------------- GitHub
$haveGh = [bool](Get-Command gh -ErrorAction SilentlyContinue)
if ($haveGh) {
  $want = 'mutshidzi-portfolio-v2', 'texnest', 'FrontendJobs', 'exam-2026', 'audiobook-maker', 'sidecar', 'family-trip-app', 'giftly', 'moments-and-milestones', 'codeteach', 'unisa-tracker', 'React-Task-Manager'
  $missing = @()
  foreach ($r in $want) { gh repo view "tshidzi02/$r" --json name 2>$null | Out-Null; if ($LASTEXITCODE -ne 0) { $missing += $r } }
  if ($missing.Count -eq 0) { Add-Row 'All 12 projects on GitHub' $true '' }
  else { Add-Row "Not on GitHub yet: $($missing -join ', ')" $false 'Portfolio folder: .\scripts\finish-github.ps1' }

  $old = gh repo view tshidzi02/FrontendJobs-old --json visibility --jq .visibility 2>$null
  if ($LASTEXITCODE -ne 0) {
    $cur = gh repo view tshidzi02/FrontendJobs --json visibility --jq .visibility 2>$null
    $leak = gh api "repos/tshidzi02/FrontendJobs/contents/project_export.txt" --jq .name 2>$null
    if ($leak) { Add-Row 'OLD FrontendJobs repo with secrets is still public' $false 'gh repo edit tshidzi02/FrontendJobs --visibility private --accept-visibility-change-consequences; gh repo rename FrontendJobs-old --repo tshidzi02/FrontendJobs --yes' }
    else { Add-Row 'Old FrontendJobs repo hidden' $true '' }
  } elseif ("$old".Trim() -eq 'PRIVATE') { Add-Row 'Old FrontendJobs repo is private (FrontendJobs-old)' $true '' }
  else { Add-Row 'FrontendJobs-old is still PUBLIC' $false 'gh repo edit tshidzi02/FrontendJobs-old --visibility private --accept-visibility-change-consequences' }
} else {
  Add-Row 'GitHub checks' 'warn' 'GitHub CLI not found - run .\scripts\finish-github.ps1 once'
}

# ---------------------------------------------------------------- portfolio content
$data = Join-Path $portfolio 'src\data\portfolio.js'
if (Test-Path $data) {
  $t = [IO.File]::ReadAllText($data)
  if ($t -match 'DigitalOcean') { Add-Row 'FrontendJobs card still says DigitalOcean' $false 'Run the card-update block from my last message' } else { Add-Row 'FrontendJobs card up to date' $true '' }
  if ($t -match "id: 'frontendjobs'[\s\S]*?github\.com/tshidzi02/FrontendJobs") { Add-Row 'FrontendJobs GitHub link on portfolio' $true '' }
  else { Add-Row 'FrontendJobs GitHub link on portfolio' $false 'Comes automatically with .\scripts\finish-github.ps1' }
  if ($t -match "id: 'seird'[\s\S]*?tags: \[[^\]]*Python") { Add-Row 'SEIR card says Python, repo is MATLAB' 'warn' 'Tell Claude which one is right' }
}
$fjFront = 'C:\dev\Computer Science Portfolio\CVPlatformV2\frontend\src\pages\DemoEntry.jsx'
if (Test-Path $fjFront) { Add-Row 'FrontendJobs GitHub folder has the newest front end' $true '' }
else { Add-Row 'FrontendJobs GitHub folder has no (or an old) front end' $false 'Run the robocopy block from my last message' }

# ---------------------------------------------------------------- things only you can confirm
Add-Row 'Demo logins added in portfolio /admin > access' 'warn' 'FrontendJobs: https://frontendjobs-1914.web.app/demo + demo code; Sidecar: its access code'
Add-Row 'New OpenAI key + Google sign-in secret (old ones were public)' 'warn' 'platform.openai.com/api-keys and console.cloud.google.com/apis/credentials, then setup-firebase.ps1 in CVPlatformV2'
Add-Row 'Spending alerts for Giftly + Trip Planner' 'warn' 'console.cloud.google.com/billing/budgets > Create budget > R200'

# ---------------------------------------------------------------- report
Write-Host ''
$rows | Sort-Object @{ e = { @{ 'TODO' = 0; 'check' = 1; 'done' = 2 }[$_.Status] } } | ForEach-Object {
  $c = @{ 'done' = 'Green'; 'TODO' = 'Red'; 'check' = 'Yellow' }[$_.Status]
  Write-Host ("[{0,-5}] {1}" -f $_.Status, $_.Task) -ForegroundColor $c
  if ($_.Next) { Write-Host ("         -> {0}" -f $_.Next) -ForegroundColor DarkGray }
}
$todo = @($rows | Where-Object Status -eq 'TODO').Count
Write-Host ''
if ($todo -eq 0) { Write-Host 'Nothing red left. Yellow items are things only you can confirm.' -ForegroundColor Green }
else { Write-Host "$todo item(s) still to do (red). Send Claude this list." -ForegroundColor Yellow }
