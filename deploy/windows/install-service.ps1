$ErrorActionPreference = 'Stop'
$serviceDir = $PSScriptRoot
$installRoot = (Resolve-Path (Join-Path $serviceDir '..')).Path
$winsw = Join-Path $serviceDir 'Rs485EdgeAgent.exe'
$node = Join-Path $installRoot 'runtime\node.exe'
$entry = Join-Path $installRoot 'app\dist\main.js'
$logs = 'C:\ProgramData\RS485EdgeAgent\logs'

if (-not (Test-Path $node)) { throw "Bundled Node.js runtime not found: $node" }
if (-not (Test-Path $entry)) { throw "Agent entry point not found: $entry" }
if (-not (Test-Path $winsw)) { throw "WinSW executable not found: $winsw" }
New-Item -ItemType Directory -Force -Path $logs | Out-Null
Push-Location $serviceDir
try {
  & $winsw install
  if ($LASTEXITCODE -ne 0) { throw "WinSW install failed with exit code $LASTEXITCODE" }
  & $winsw start
  if ($LASTEXITCODE -ne 0) { throw "WinSW start failed with exit code $LASTEXITCODE" }
  & $winsw status
} finally { Pop-Location }
