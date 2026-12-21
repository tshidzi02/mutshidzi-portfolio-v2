# Switches a Firebase project to the Blaze (pay-as-you-go) plan from the terminal,
# and adds a monthly budget email alert so there are no surprise bills.
#
#   .\scripts\firebase-blaze.ps1                          -> the project in this folder's .firebaserc
#   .\scripts\firebase-blaze.ps1 -Project giftly-ae2bc    -> a specific project
#   .\scripts\firebase-blaze.ps1 -Project x -Budget 300   -> alert at R300 (in your billing currency)
#
# Blaze is needed for Cloud Functions, Cloud Run and Secret Manager. Small sites
# usually stay inside the free allowance, so the bill is often R0.
param(
  [string]$Project,
  [int]$Budget = 0
)
$ErrorActionPreference = 'Continue'

function Fail($m) { Write-Host $m -ForegroundColor Red; exit 1 }

if (-not $Project) {
  $rc = Join-Path (Get-Location) '.firebaserc'
  if (Test-Path $rc) { $Project = ((Get-Content $rc -Raw) | ConvertFrom-Json).projects.default }
}
if (-not $Project) { $Project = (Read-Host "Firebase project ID").Trim() }
if (-not $Project) { Fail "No project ID." }

# gcloud
if (-not (Get-Command gcloud -ErrorAction SilentlyContinue)) {
  Write-Host "Installing Google Cloud CLI (gcloud)..." -ForegroundColor Yellow
  winget install --id Google.CloudSDK -e --accept-package-agreements --accept-source-agreements
  Fail "Installed. Close VS Code completely, reopen it, and run this again."
}
$acct = (gcloud config get-value account 2>$null)
if (-not $acct) { gcloud auth login; $acct = (gcloud config get-value account 2>$null) }
Write-Host "Google account: $acct"

# already on Blaze?
$info = gcloud billing projects describe $Project --format="value(billingEnabled,billingAccountName)" 2>$null
if ($info -match '^True') {
  Write-Host "$Project is already on the Blaze plan." -ForegroundColor Green
  $billing = ($info -split "\s+")[1] -replace '^billingAccounts/', ''
} else {
  $accounts = @(gcloud billing accounts list --filter="open=true" --format="value(name,displayName)" 2>$null | Where-Object { $_ })
  if ($accounts.Count -eq 0) {
    Write-Host "You don't have a billing account with a card on it yet." -ForegroundColor Yellow
    Write-Host "Opening the page to add one - add your card there, then run this script again."
    Start-Process 'https://console.cloud.google.com/billing/create'
    exit 1
  }
  if ($accounts.Count -eq 1) {
    $pick = $accounts[0]
  } else {
    for ($i = 0; $i -lt $accounts.Count; $i++) { Write-Host "  [$($i + 1)] $($accounts[$i])" }
    $n = [int](Read-Host "Which billing account? (number)")
    $pick = $accounts[$n - 1]
  }
  $billing = ($pick -split "\s+")[0] -replace '^billingAccounts/', ''
  Write-Host "Linking $Project to billing account $billing ..."
  gcloud billing projects link $Project --billing-account=$billing
  if ($LASTEXITCODE -ne 0) { Fail "Couldn't switch it on. Check you own the project and the billing account, then try again." }
  Write-Host "$Project is now on the Blaze plan." -ForegroundColor Green
}

# budget alert (emails you at 50%, 90% and 100%; it does NOT switch anything off)
$currency = (gcloud billing accounts describe $billing --format="value(currencyCode)" 2>$null)
if (-not $Budget) { if ($currency -eq 'ZAR') { $Budget = 200 } else { $Budget = 10 } }
$existing = gcloud billing budgets list --billing-account=$billing --format="value(displayName)" 2>$null
if ($existing -match [regex]::Escape("$Project budget")) {
  Write-Host "Budget alert already set up for $Project."
} else {
  gcloud services enable billingbudgets.googleapis.com --project $Project 2>$null | Out-Null
  gcloud billing budgets create --billing-account=$billing --display-name="$Project budget" `
    --budget-amount="$Budget$currency" --filter-projects="projects/$Project" `
    --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0 2>&1 | Out-Host
  if ($LASTEXITCODE -eq 0) {
    Write-Host "Budget alert: you'll get an email at 50%, 90% and 100% of $Budget $currency a month." -ForegroundColor Green
  } else {
    Write-Host "Couldn't add the budget alert automatically. Add it at https://console.cloud.google.com/billing/budgets" -ForegroundColor Yellow
  }
}
