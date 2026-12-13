$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot
$projects = @(Get-ChildItem -LiteralPath $root -Directory | Where-Object { Test-Path (Join-Path $_.FullName 'docker-compose.yml') } | Sort-Object Name)
foreach ($project in $projects) {
    Push-Location $project.FullName
    try {
        Write-Host "Parando $($project.Name)..." -ForegroundColor Gray
        docker compose stop
        if ($LASTEXITCODE -ne 0) { Write-Warning "Falha ao parar $($project.Name)." }
    } finally { Pop-Location }
}
Write-Host 'Containers parados. Volumes e dados foram preservados.' -ForegroundColor Green
Write-Host 'Não use docker compose down -v: isso apagaria os volumes de dados.' -ForegroundColor Yellow