# Run the portfolio locally at http://localhost:5173
Set-Location $PSScriptRoot
if (-not (Test-Path 'node_modules')) { npm install }
npm run dev
