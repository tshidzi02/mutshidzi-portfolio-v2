# List the enquiries people sent through the website (newest first).
#   .\scripts\show-enquiries.ps1
#   .\scripts\show-enquiries.ps1 -Reviews      reviews waiting for approval
#   .\scripts\show-enquiries.ps1 -Approve <id> approve a review

param([switch]$Reviews, [string]$Approve)

$root = Split-Path $PSScriptRoot -Parent
$project = (Get-Content (Join-Path $root '.firebaserc') -Raw | ConvertFrom-Json).projects.default
$site = (Get-Content (Join-Path $root 'firebase.json') -Raw | ConvertFrom-Json).hosting.site
$key = (& firebase functions:secrets:access MM_ADMIN_KEY --project $project 2>$null | Out-String).Trim()
if (-not $key) { Write-Host "Couldn't read the admin key. Run: firebase login" -ForegroundColor Red; exit 1 }
$h = @{ 'x-admin-key' = $key }
$api = "https://$site.web.app/api"

if ($Approve) {
  Invoke-RestMethod -Method Patch -Uri "$api/testimonials/$Approve/approve" -Headers $h | Format-List name, event, approved
  exit 0
}
if ($Reviews) {
  (Invoke-RestMethod -Uri "$api/testimonials/all" -Headers $h).data |
    Where-Object { -not $_.approved } | Format-List id, name, event, text, createdAt
  exit 0
}
$r = Invoke-RestMethod -Uri "$api/enquiries" -Headers $h
Write-Host "$($r.count) enquiries" -ForegroundColor Cyan
$r.data | Format-Table @{ n = 'Date'; e = { ([datetime]$_.createdAt).ToString('yyyy-MM-dd') } }, name, email, whatsapp, eventType, eventDate, packageName, estimatedTotal, status -AutoSize
