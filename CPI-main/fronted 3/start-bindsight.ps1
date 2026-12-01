param([string]$Python = '')
$ErrorActionPreference = 'Stop'
$backend = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..\perceiver-cpi-main'))
$runtime = Join-Path $PSScriptRoot '.runtime'
New-Item -ItemType Directory -Force -Path $runtime | Out-Null
if (!$Python) {
    foreach ($candidate in @((Join-Path $backend '.venv\Scripts\python.exe'), (Join-Path $backend '.runtime\python\python.exe'))) {
        if (Test-Path -LiteralPath $candidate) { $Python = $candidate; break }
    }
}
function Ready($url) { try { return (Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 2).StatusCode -eq 200 } catch { return $false } }
function Await-Server($url, $process, $log) {
    for ($attempt=0; $attempt -lt 120; $attempt++) {
        if (Ready $url) { return }
        if ($process.HasExited) { throw "Server exited. See $log" }
        Start-Sleep -Milliseconds 500
    }
    throw "Server did not become ready. See $log"
}
if (!$Python) { throw 'Python is missing. Install the documented project runtime first.' }
$service = try { Invoke-RestMethod 'http://127.0.0.1:8000/api/docking/status' -TimeoutSec 3 } catch { $null }
if ($service.connected) {
    $apiUrl = 'http://127.0.0.1:8000'
} else {
    $launcher = Join-Path $backend 'start_local.ps1'
    & $launcher -Python $Python | Out-Host
    $servers = Get-Content (Join-Path $backend '.runtime/local_servers.json') -Raw | ConvertFrom-Json
    $apiUrl = $servers.app_url
}
$schema = Invoke-RestMethod "$apiUrl/openapi.json"
if (!$schema.paths.'/api/experimental/pose') { throw "Restart the BindSight API at $apiUrl to load the updated pose endpoints." }
if (!(Ready 'http://127.0.0.1:5175/')) {
    $nodePath=(Get-Command node -ErrorAction Stop).Source
    $vite=Join-Path $PSScriptRoot 'node_modules\vite\bin\vite.js'
    if (!(Test-Path -LiteralPath $vite)) { throw 'Run npm.cmd ci from fronted 3 first.' }
    $env:BACKEND_URL=$apiUrl
    $frontendLog=Join-Path $runtime 'frontend.err.log'
    $ui = Start-Process -FilePath $nodePath -ArgumentList "`"$vite`" --host 127.0.0.1 --port 5175 --strictPort" -WorkingDirectory $PSScriptRoot -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $runtime 'frontend.out.log') -RedirectStandardError $frontendLog
    Await-Server 'http://127.0.0.1:5175/' $ui $frontendLog
}
$frontendSchema = Invoke-RestMethod 'http://127.0.0.1:5175/openapi.json'
$docking = Invoke-RestMethod 'http://127.0.0.1:5175/api/docking/status'
if (!$docking.connected -or !$frontendSchema.paths.'/api/experimental/pose') { throw 'Frontend is reachable but its API proxy is not connected to the backend.' }
Write-Output 'BindSight: http://127.0.0.1:5175/'
Write-Output "API docs: $apiUrl/docs"
