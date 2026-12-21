# Helper used by the finish-everything scripts: add or update a row in
# scripts\deploy-projects.csv  (name,path,deploy,command) so `deployall`
# knows about the project.

function Set-DeployRow {
  param([string]$Name, [string]$Path, [string]$Deploy = 'yes')
  $csv = Join-Path $PSScriptRoot 'deploy-projects.csv'
  $lines = @()
  if (Test-Path $csv) { $lines = @(Get-Content $csv) }
  $new = "$Name,`"$Path`",$Deploy,"
  $found = $false
  for ($i = 0; $i -lt $lines.Count; $i++) {
    if ($lines[$i] -match ('^\s*"?' + [regex]::Escape($Name) + '"?\s*,')) { $lines[$i] = $new; $found = $true }
  }
  if (-not $found) { $lines += $new }
  [IO.File]::WriteAllLines($csv, [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))
}
