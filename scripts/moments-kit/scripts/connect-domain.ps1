# Connect momentsandmilestones.co.za (and www.) to the Firebase site,
# then show exactly which DNS records to add and remove.
#
#   .\scripts\connect-domain.ps1           connect + show the DNS records
#   .\scripts\connect-domain.ps1 -Check    just check progress

param(
  [string]$Domain = 'momentsandmilestones.co.za',
  [string]$Project,
  [string]$Site,
  [switch]$Check
)

$ErrorActionPreference = 'Continue'
$root = Split-Path $PSScriptRoot -Parent
if (-not $Project) { try { $Project = (Get-Content (Join-Path $root '.firebaserc') -Raw | ConvertFrom-Json).projects.default } catch {} }
if (-not $Site) { try { $Site = (Get-Content (Join-Path $root 'firebase.json') -Raw | ConvertFrom-Json).hosting.site } catch {} }
if (-not $Project -or -not $Site) { Write-Host 'Run .\scripts\setup-firebase.ps1 first.' -ForegroundColor Red; exit 1 }

$token = (& gcloud auth print-access-token 2>$null | Out-String).Trim()
if (-not $token) {
  Write-Host 'Signing in to Google Cloud (a browser opens)...' -ForegroundColor Yellow
  & gcloud auth login | Out-Host
  $token = (& gcloud auth print-access-token 2>$null | Out-String).Trim()
}
if (-not $token) { Write-Host "Couldn't sign in to gcloud." -ForegroundColor Red; exit 1 }

$headers = @{ Authorization = "Bearer $token"; 'x-goog-user-project' = $Project }
$base = "https://firebasehosting.googleapis.com/v1beta1/projects/$Project/sites/$Site/customDomains"

function Get-Dom($name) {
  try { return Invoke-RestMethod -Uri "$base/$name" -Headers $headers -Method Get } catch { return $null }
}
function Add-Dom($name, $body) {
  try {
    Invoke-RestMethod -Uri "$($base)?customDomainId=$name" -Headers $headers -Method Post `
      -ContentType 'application/json' -Body ($body | ConvertTo-Json) | Out-Null
    Write-Host "  Added $name to $Site" -ForegroundColor Green
    return $true
  } catch {
    $msg = $_.ErrorDetails.Message; if (-not $msg) { $msg = $_.Exception.Message }
    Write-Host "  Couldn't add ${name}: $msg" -ForegroundColor Red
    return $false
  }
}
function Host-Of($fqdn) {
  $f = $fqdn.TrimEnd('.')
  if ($f -eq $Domain) { return '@' }
  if ($f.EndsWith(".$Domain")) { return $f.Substring(0, $f.Length - $Domain.Length - 1) }
  return $f
}

$names = @($Domain, "www.$Domain")

if (-not $Check) {
  Write-Host ''
  Write-Host "==> Connecting $Domain to https://$Site.web.app" -ForegroundColor Cyan
  if (-not (Get-Dom $Domain)) { [void](Add-Dom $Domain @{}) } else { Write-Host "  $Domain already connected" -ForegroundColor Green }
  if (-not (Get-Dom "www.$Domain")) { [void](Add-Dom "www.$Domain" @{ redirectTarget = $Domain }) } else { Write-Host "  www.$Domain already connected" -ForegroundColor Green }
  Start-Sleep -Seconds 8
}

$rows = @()
$allLive = $true
foreach ($n in $names) {
  $d = $null
  for ($i = 0; $i -lt 6 -and -not $d; $i++) { $d = Get-Dom $n; if (-not $d) { Start-Sleep -Seconds 5 } }
  if (-not $d) { Write-Host "  $n is not connected. Run without -Check first." -ForegroundColor Red; $allLive = $false; continue }
  $cert = ''; if ($d.cert) { $cert = $d.cert.state }
  $color = 'Yellow'
  if ($d.hostState -eq 'HOST_ACTIVE' -and $d.ownershipState -eq 'OWNERSHIP_ACTIVE' -and $cert -eq 'CERT_ACTIVE') { $color = 'Green' } else { $allLive = $false }
  Write-Host ("  {0,-32} {1,-14} {2,-20} {3}" -f $n, $d.hostState, $d.ownershipState, $cert) -ForegroundColor $color
  if ($d.requiredDnsUpdates -and $d.requiredDnsUpdates.desired) {
    foreach ($set in $d.requiredDnsUpdates.desired) {
      foreach ($r in @($set.records)) {
        if ($r.requiredAction -and $r.requiredAction -ne 'NONE') {
          $rows += [pscustomobject]@{ Do = $r.requiredAction; Host = (Host-Of $r.domainName); Type = $r.type; Value = $r.rdata }
        }
      }
    }
  }
  if ($d.requiredDnsUpdates -and $d.requiredDnsUpdates.discovered) {
    foreach ($set in $d.requiredDnsUpdates.discovered) {
      foreach ($r in @($set.records)) {
        if ($r.requiredAction -eq 'REMOVE') {
          $rows += [pscustomobject]@{ Do = 'REMOVE'; Host = (Host-Of $r.domainName); Type = $r.type; Value = $r.rdata }
        }
      }
    }
  }
}

$rows = @($rows | Sort-Object Do, Host, Type, Value -Unique)
if ($rows.Count -gt 0) {
  Write-Host ''
  Write-Host 'Make these DNS changes where your domain is managed' -ForegroundColor Cyan
  Write-Host "(Domains.co.za: log in -> My Domains -> $Domain -> Manage DNS)."
  Write-Host 'Host "@" means leave the name blank.'
  $rows | Format-Table -AutoSize | Out-Host
  Write-Host 'Wait 30-60 minutes after saving, then run:  .\scripts\connect-domain.ps1 -Check'
} elseif ($allLive) {
  Write-Host ''
  Write-Host "$Domain is live on Firebase with HTTPS." -ForegroundColor Green
} else {
  Write-Host ''
  Write-Host 'DNS looks right. Google is still checking it and making the HTTPS certificate (up to 24 hours).' -ForegroundColor Yellow
  Write-Host 'Check again later with:  .\scripts\connect-domain.ps1 -Check'
}
exit 0
