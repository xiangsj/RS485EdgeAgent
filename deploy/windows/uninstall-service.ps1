$ErrorActionPreference = 'Stop'
$serviceDir = $PSScriptRoot
$winsw = Join-Path $serviceDir 'Rs485EdgeAgent.exe'
Push-Location $serviceDir
try {
  & $winsw stop
  & $winsw uninstall
  if ($LASTEXITCODE -ne 0) { throw "WinSW uninstall failed with exit code $LASTEXITCODE" }
} finally { Pop-Location }
