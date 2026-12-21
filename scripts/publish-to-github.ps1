# Puts your projects on GitHub safely, from the VS Code terminal.
#
#   One project:
#     .\scripts\publish-to-github.ps1 -Path "C:\path\to\texnest" -Name texnest
#     (add -Private to make it private; repos are public by default so recruiters can see them)
#
#   All projects at once:
#     1. open scripts\github-projects.csv and fill in the "path" column
#     2. .\scripts\publish-to-github.ps1 -List scripts\github-projects.csv
#
# For every project it:
#   - adds a .gitignore so node_modules, .env files, builds and keys are never uploaded
#   - SCANS FOR API KEYS AND PASSWORDS and stops that project if it finds any
#   - commits, creates the GitHub repo (or uses the one that's already there) and pushes
#   - writes scripts\github-results.csv with every repo link for your portfolio
param(
  [string]$Path,
  [string]$Name,
  [switch]$Private,
  [string]$Description = '',
  [string]$List
)

$ErrorActionPreference = 'Continue'
$here = Split-Path -Parent $PSScriptRoot

function Step($msg) { Write-Host ""; Write-Host "==> $msg" -ForegroundColor Cyan }

# ---------- tools ----------
function Ensure-Tool($cmd, $wingetId, $label) {
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return $true }
  Write-Host "$label isn't installed - installing with winget..." -ForegroundColor Yellow
  winget install --id $wingetId -e --source winget --accept-package-agreements --accept-source-agreements
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
  if (Get-Command $cmd -ErrorAction SilentlyContinue) { return $true }
  Write-Host "Couldn't find $cmd after installing. Close VS Code completely, reopen it, and run this again." -ForegroundColor Red
  return $false
}
if (-not (Ensure-Tool git 'Git.Git' 'Git')) { exit 1 }
if (-not (Ensure-Tool gh 'GitHub.cli' 'GitHub CLI')) { exit 1 }

gh auth status 2>$null | Out-Null
if ($LASTEXITCODE -ne 0) {
  Step "Signing in to GitHub (choose GitHub.com > HTTPS > Login with a web browser)"
  gh auth login
  if ($LASTEXITCODE -ne 0) { exit 1 }
}
gh auth setup-git 2>$null | Out-Null
$ghUser = (gh api user --jq .login).Trim()
Write-Host "GitHub account: $ghUser"

if (-not (git config --global user.name)) { git config --global user.name $ghUser }
if (-not (git config --global user.email)) { git config --global user.email "$ghUser@users.noreply.github.com" }

# ---------- safety lists ----------
$ignoreLines = @(
  'node_modules/', 'dist/', 'build/', '.next/', '.firebase/', 'backups/',
  '.env', '.env.*', '!.env.example', '*.local',
  '.venv/', 'venv/', '__pycache__/', '*.pyc',
  '*.log', 'firebase-debug.log', 'firestore-debug.log',
  '*.pem', '*.key', 'id_rsa*', '*serviceAccount*.json', '*firebase-adminsdk*.json', 'credentials.json', 'token.json',
  'client_secret*.json', '*client_secret*.json', 'project_export*.txt', 'MyWholeProject*.txt', '*.p12', '*.pfx',
  '*.sqlite', '*.sqlite3', '*.db', 'functions/app/', 'scripts/deploy-logs/', 'scripts/github-results.csv',
  '.DS_Store', 'Thumbs.db'
)
# patterns that look like real secrets
# patterns that look like real secrets (POSIX regex, no quotes, so git reads them the same everywhere)
$secretPatterns = @(
  'sk-ant-[A-Za-z0-9_-]{20,}',                        # Anthropic
  'sk-(proj-)?[A-Za-z0-9_-]{30,}',                    # OpenAI
  'AKIA[0-9A-Z]{16}',                                 # AWS
  'ghp_[A-Za-z0-9]{30,}',                             # GitHub token
  'xox[abpr]-[A-Za-z0-9-]{10,}',                      # Slack
  'BEGIN [A-Z ]*PRIVATE KEY',                         # private keys / service accounts
  'private_key_id',
  'ELEVEN(LABS)?_API_KEY[[:space:]]*=[[:space:]]*.?[A-Za-z0-9]{20,}',
  '(api[_-]?key|secret|password)[[:space:]]*[:=][[:space:]]*.?[A-Za-z0-9_-]{24,}',
  '.client_secret.[[:space:]]*:[[:space:]]*.[A-Za-z0-9_-]{10,}',  # Google sign-in secret file
  'GOCSPX-[A-Za-z0-9_-]{20,}',                        # Google OAuth client secret
  'postgres(ql)?://[A-Za-z0-9_]+:[^@[:space:]<>]{8,}@'  # database URL with a password
)
$secretRegex = ($secretPatterns -join '|')

# Firebase web API keys (start with AIza) are meant to be public, so they aren't flagged
# Placeholders like OPENAI_API_KEY=your_openai_key_here are fine - unless the line also holds a real-looking key
$realKey = 'sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9_-]{30,}|AKIA[0-9A-Z]{16}|ghp_[A-Za-z0-9]{30,}|GOCSPX-[A-Za-z0-9_-]{20,}|BEGIN [A-Z ]*PRIVATE KEY'
function Drop-FirebaseWebKeys($lines) {
  @($lines) | Where-Object { $_ -and ($_ -notmatch 'AIza[0-9A-Za-z_-]{30,}' -or $_ -match 'sk-|AKIA|PRIVATE KEY|ghp_|private_key_id') } |
    Where-Object { $_ -notmatch '://(user|username|USER|postgres):(pass|password|PASSWORD|YOUR_PASSWORD|your-password|changeme)@' } |
    Where-Object { ($_ -match $realKey) -or ($_ -notmatch '(?i)(your[_-]|_here\b|<[^>]+>|x{6,}|placeholder|changeme|example[_-]?key|replace[_-]?me|\.\.\.)') }
}
# this script and the zip tool contain the key patterns themselves - don't scan them
# also skip installed libraries (.venv, node_modules): they contain example keys, not yours
$scanSkip = @('.', ':!scripts/publish-to-github.ps1', ':!scripts/zip-for-claude.ps1',
  ':(exclude,glob)**/site-packages/**', ':(exclude,glob)**/node_modules/**',
  ':(exclude,glob).venv/**', ':(exclude,glob)venv/**', ':(exclude,glob)**/.venv/**', ':(exclude,glob)**/venv/**')

function Publish-One($path, $name, $isPrivate, $description) {
  $result = [ordered]@{ name = $name; status = ''; url = ''; note = '' }
  if (-not $path -or -not (Test-Path $path)) { $result.status = 'skipped'; $result.note = "folder not found: $path"; return $result }
  if (-not $name) { $name = (Split-Path -Leaf $path) -replace '[^A-Za-z0-9._-]', '-'; $result.name = $name }

  Step "$name   ($path)"
  Push-Location $path
  try {
    # .gitignore
    $gi = '.gitignore'
    $existing = @()
    if (Test-Path $gi) { $existing = Get-Content $gi }
    $missing = $ignoreLines | Where-Object { $existing -notcontains $_ }
    if ($missing) {
      Add-Content $gi ("`n# added by publish-to-github`n" + ($missing -join "`n"))
      Write-Host "  .gitignore updated"
    }

    if (-not (Test-Path '.git')) { git init -b main | Out-Null; Write-Host "  new git repo" }

    # stop tracking anything that should now be ignored (e.g. an .env committed earlier)
    git rm -r --cached --quiet --ignore-unmatch .env .env.local node_modules dist build functions/app .venv venv '__pycache__' 'client_secret*.json' 'project_export*.txt' 'MyWholeProject*.txt' 2>$null | Out-Null
    git add -A 2>$null

    # 1) secret scan of everything about to be uploaded
    $hits = Drop-FirebaseWebKeys (git grep --cached -n -I -i -E $secretRegex -- @scanSkip 2>$null)
    if ($hits) {
      git reset --quiet
      Write-Host "  STOPPED: these lines look like API keys or passwords:" -ForegroundColor Red
      $hits | Select-Object -First 15 | ForEach-Object {
        # show where, but hide most of the secret itself
        $line = $_ -replace '([A-Za-z0-9_\-]{6})[A-Za-z0-9_\-]{10,}', '$1********'
        Write-Host "    $line" -ForegroundColor Red
      }
      Write-Host "  Move these into a .env file (which is ignored), then run this again." -ForegroundColor Yellow
      Write-Host "  If a key was ever on GitHub or shared, create a new key on the provider's site and delete the old one." -ForegroundColor Yellow
      $result.status = 'BLOCKED'; $result.note = 'possible secret in files - see terminal'
      return $result
    }

    # 2) secret scan of OLD commits too (a key deleted later still exists in history)
    $old = @()
    foreach ($rev in (git rev-list --all 2>$null | Select-Object -First 200)) {
      $f = Drop-FirebaseWebKeys (git grep -n -I -i -E $secretRegex $rev -- @scanSkip 2>$null)
      if ($f) { $old += ($f | ForEach-Object { ($_ -split ':')[1] }) }
    }
    if ($old.Count -gt 0) {
      Write-Host "  STOPPED: an older commit contains what looks like a key:" -ForegroundColor Red
      $old | Select-Object -Unique -First 10 | ForEach-Object { Write-Host "    $_" -ForegroundColor Red }
      Write-Host "  Safest fix: replace that key at the provider, then ask me to help clean the history." -ForegroundColor Yellow
      git reset --quiet
      $result.status = 'BLOCKED'; $result.note = 'secret in old commit'
      return $result
    }

    # 3) GitHub rejects files over 100 MB
    $big = git ls-files -s | ForEach-Object { ($_ -split "\s+", 4)[3] } | Where-Object { $_ -and (Test-Path $_) -and ((Get-Item $_).Length -gt 95MB) }
    if ($big) {
      git reset --quiet
      Write-Host "  STOPPED: files too big for GitHub (over 95 MB): $($big -join ', ')" -ForegroundColor Red
      Write-Host "  Add them to .gitignore and run again." -ForegroundColor Yellow
      $result.status = 'BLOCKED'; $result.note = 'file over 95 MB'
      return $result
    }

    $pending = git status --porcelain
    if ($pending) { git commit --quiet -m ("Portfolio snapshot " + (Get-Date -Format 'yyyy-MM-dd')) | Out-Host; Write-Host "  committed" }
    elseif (-not (git rev-parse --verify HEAD 2>$null)) { $result.status = 'skipped'; $result.note = 'empty folder'; return $result }

    $branch = (git rev-parse --abbrev-ref HEAD).Trim()
    $origin = git remote get-url origin 2>$null

    if ($origin) {
      git push -u origin $branch 2>&1 | Out-Host
    } else {
      gh repo view "$ghUser/$name" --json name 2>$null | Out-Null
      if ($LASTEXITCODE -eq 0) {
        Write-Host "  repo $ghUser/$name already exists - connecting to it"
        git remote add origin "https://github.com/$ghUser/$name.git"
        git push -u origin $branch 2>&1 | Out-Host
      } else {
        $vis = '--public'; if ($isPrivate) { $vis = '--private' }
        $args2 = @('repo', 'create', $name, $vis, '--source', '.', '--remote', 'origin', '--push')
        if ($description) { $args2 += @('--description', $description) }
        gh @args2 2>&1 | Out-Host
      }
    }

    if ($LASTEXITCODE -ne 0) {
      $result.status = 'FAILED'
      $result.note = 'push failed - if GitHub already has different commits, run: git pull --rebase origin ' + $branch + ' then try again'
    } else {
      $url = (gh repo view --json url --jq .url 2>$null)
      if (-not $url) { $url = "https://github.com/$ghUser/$name" }
      $result.status = 'done'; $result.url = $url.Trim()
      Write-Host "  -> $($result.url)" -ForegroundColor Green
    }
  } finally {
    Pop-Location
  }
  return $result
}

# ---------- run ----------
$results = @()
if ($List) {
  if (-not (Test-Path $List)) { Write-Host "Can't find $List" -ForegroundColor Red; exit 1 }
  foreach ($row in (Import-Csv $List)) {
    if (-not $row.path) { $results += [pscustomobject]@{ name = $row.name; status = 'skipped'; url = ''; note = 'no path filled in' }; continue }
    $results += [pscustomobject](Publish-One $row.path $row.name ($row.visibility -eq 'private') $row.description)
  }
} elseif ($Path) {
  $results += [pscustomobject](Publish-One $Path $Name $Private.IsPresent $Description)
} else {
  Write-Host "Give -Path <folder> (and -Name <repo>), or -List scripts\github-projects.csv" -ForegroundColor Yellow
  exit 1
}

Step "Summary"
$results | Format-Table name, status, url -AutoSize | Out-Host
$results | Where-Object { $_.note } | ForEach-Object { Write-Host "  $($_.name): $($_.note)" -ForegroundColor Yellow }
$out = Join-Path $here 'scripts\github-results.csv'
$results | Export-Csv $out
Write-Host "Saved to $out - paste the links into your portfolio's /admin > projects (Links box: GitHub | url)."
