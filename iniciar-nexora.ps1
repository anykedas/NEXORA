$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$projects = @(Get-ChildItem -LiteralPath $root -Directory | Where-Object {
    $_.Name -ne 'NEXORA-Portfolio' -and
    (Test-Path (Join-Path $_.FullName 'docker-compose.yml')) -and
    (Test-Path (Join-Path $_.FullName 'Dockerfile')) -and
    (Test-Path (Join-Path $_.FullName 'server.js'))
} | Sort-Object Name)
if ($projects.Count -ne 20) { throw "Esperadas 20 aplicações; encontradas $($projects.Count)." }

Write-Host 'Inicializando os 20 produtos NEXORA em Docker Compose...' -ForegroundColor Cyan
foreach ($project in $projects) {
    Push-Location $project.FullName
    try {
        Write-Host "Iniciando $($project.Name)..." -ForegroundColor Gray
        docker compose up -d app
        if ($LASTEXITCODE -ne 0) { throw "Falha ao iniciar $($project.Name)." }
    } finally { Pop-Location }
}

$portfolio = Join-Path $root 'NEXORA-Portfolio'
Push-Location $portfolio
try {
    Write-Host 'Iniciando NEXORA Portfolio...' -ForegroundColor Gray
    docker compose up -d portfolio
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar o portfólio.' }
} finally { Pop-Location }

Write-Host 'Aguardando os endpoints de saúde...' -ForegroundColor Cyan
for ($port = 8765; $port -le 8784; $port++) {
    $ready = $false
    for ($attempt = 0; $attempt -lt 30; $attempt++) {
        try {
            $health = Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/health" -TimeoutSec 3
            if ($health.status -eq 'ok' -and $health.database -eq 'connected') { $ready = $true; break }
        } catch { Start-Sleep -Seconds 2 }
    }
    if (-not $ready) { throw "Aplicação na porta $port não ficou saudável." }
    Write-Host "OK $port" -ForegroundColor Green
}
$hub = Invoke-RestMethod -Uri 'http://127.0.0.1:8785/api/health' -TimeoutSec 5
if ($hub.status -ne 'ok') { throw 'Portfólio não ficou saudável.' }
Write-Host 'NEXORA disponível em http://127.0.0.1:8785' -ForegroundColor Green
Write-Host 'Acesso restrito ao próprio computador (loopback).' -ForegroundColor Yellow