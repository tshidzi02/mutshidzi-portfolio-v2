# Zips a project so you can upload it to Claude - WITHOUT node_modules, venv,
# .env files, builds, caches, databases or key files. Also warns if a real API key
# is written inside the code.
#
#   .\scripts\zip-for-claude.ps1 -Path "C:\...\frontendjobs"
#   .\scripts\zip-for-claude.ps1 -Path "C:\...\moments-and-milestones" -Name moments-and-milestones
#
# The zip goes to your Downloads folder as <name>-upload.zip
param(
  [string]$Path = (Get-Location).Path,
  [string]$Name
)
$ErrorActionPreference = 'Stop'
$src = (Resolve-Path $Path).Path.TrimEnd('\')
if (-not $Name) { $Name = Split-Path -Leaf $src }
$out = Join-Path $env:USERPROFILE "Downloads\$Name-upload.zip"

$skipDirs  = 'node_modules','venv','.venv','env','__pycache__','.git','dist','build','.next','.firebase',
             '.pytest_cache','.mypy_cache','backups','instance','deploy-logs','.vercel','.parcel-cache'
$skipFiles = '*.pyc','*.log','*.sqlite','*.sqlite3','*.db','*.pem','*.key','*serviceAccount*.json',
             '*firebase-adminsdk*.json','credentials.json','token.json','*.zip',
             'client_secret*.json','*client_secret*.json','project_export*.txt','*.p12','*.pfx'
$keyPattern = 'sk-ant-[A-Za-z0-9_-]{20,}|sk-(proj-)?[A-Za-z0-9_-]{30,}|BEGIN [A-Z ]*PRIVATE KEY|GOCSPX-[A-Za-z0-9_-]{20,}|postgres(ql)?://[^:\s]+:[^@\s]+@'

Add-Type -AssemblyName System.IO.Compression, System.IO.Compression.FileSystem
if (Test-Path $out) { Remove-Item $out -Force }
$zip = [System.IO.Compression.ZipFile]::Open($out, 'Create')
$added = 0; $left = @(); $warn = @()
try {
  Get-ChildItem $src -Recurse -File -Force | ForEach-Object {
    $rel = $_.FullName.Substring($src.Length).TrimStart('\')
    $parts = $rel -split '\\'
    $fname = $_.Name
    $isEnv = ($fname -like '.env*' -and $fname -ne '.env.example') -or $fname -like '*.env'
    $badDir = $parts[0..($parts.Count - 2)] | Where-Object { $skipDirs -contains $_ }
    if ($parts.Count -eq 1) { $badDir = $null }
    $badFile = $skipFiles | Where-Object { $fname -like $_ }
    if ($badDir -or $_.Length -gt 50MB) { return }
    if ($isEnv -or $badFile) { $left += $rel; return }
    if ($_.Length -lt 2MB -and $_.Extension -match '\.(py|js|jsx|ts|tsx|json|txt|md|yml|yaml|toml|cfg|ini|html|php|env)$') {
      # ignore obvious placeholders like user:pass@host or <password>
      $hits = Select-String -Path $_.FullName -Pattern $keyPattern -AllMatches -ErrorAction SilentlyContinue |
        ForEach-Object { $_.Matches.Value } |
        Where-Object { $_ -notmatch '(?i)user:pass@|<[a-z_]+>|your[-_]?key|example|xxxx|\.\.\.' }
      if ($hits) { $warn += $rel }
    }
    [System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, $_.FullName, ("$Name/" + ($rel -replace '\\', '/'))) | Out-Null
    $added++
  }
} finally { $zip.Dispose() }

Write-Host ""
Write-Host "Zipped $added files -> $out  ($([math]::Round((Get-Item $out).Length / 1MB, 1)) MB)" -ForegroundColor Green
if ($left) { Write-Host "Left out on purpose (secrets / databases): $($left -join ', ')" -ForegroundColor DarkGray }
if ($warn) {
  Write-Host ""
  Write-Host "WARNING - these files seem to contain a real key or database password:" -ForegroundColor Red
  $warn | ForEach-Object { Write-Host "   $_" -ForegroundColor Red }
  Write-Host "Don't upload yet - send Claude just these file names first." -ForegroundColor Red
  Remove-Item $out -Force
  Write-Host "(The zip was deleted so it can't be uploaded by accident.)" -ForegroundColor Red
}
