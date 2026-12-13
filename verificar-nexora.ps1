$ErrorActionPreference = 'Continue'
$root = $PSScriptRoot
$names = @(
'NEXORA Gestão','NEXORA Clientes','NEXORA Atendimento','NEXORA Projetos','NEXORA Agenda',
'NEXORA Financeiro','NEXORA Estoque','NEXORA Compras','NEXORA Contratos','NEXORA Pessoas',
'NEXORA Propostas','NEXORA Ativos','NEXORA Serviços','NEXORA Cursos','NEXORA Imóveis',
'NEXORA Eventos','NEXORA Marketing','NEXORA Documentos','NEXORA Pesquisas','NEXORA Indicadores'
)
$results = @()
for ($port = 8765; $port -le 8784; $port++) {
    $index = $port - 8765
    $http = 'FAIL'
    $api = 'FAIL'
    try {
        $page = Invoke-WebRequest -Uri "http://127.0.0.1:$port/" -UseBasicParsing -TimeoutSec 5
        if ($page.StatusCode -eq 200) { $http = 'OK' }
    } catch {}
    try {
        $health = Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/health" -TimeoutSec 5
        if ($health.status -eq 'ok' -and $health.database -eq 'connected') { $api = 'OK' }
    } catch {}
    $results += [pscustomobject]@{Produto=$names[$index]; Porta=$port; HTTP=$http; API=$api}
}
$hubHttp = 'FAIL'; $hubApi = 'FAIL'
try { if ((Invoke-WebRequest -Uri 'http://127.0.0.1:8785/' -UseBasicParsing -TimeoutSec 5).StatusCode -eq 200) { $hubHttp='OK' } } catch {}
try { if ((Invoke-RestMethod -Uri 'http://127.0.0.1:8785/api/health' -TimeoutSec 5).status -eq 'ok') { $hubApi='OK' } } catch {}
$results += [pscustomobject]@{Produto='NEXORA Portfolio'; Porta=8785; HTTP=$hubHttp; API=$hubApi}
$results | Format-Table -AutoSize
$httpOk = @($results | Where-Object HTTP -eq 'OK').Count
$appResults = @($results | Where-Object { $_.Porta -ne 8785 })
$apiOk = @($appResults | Where-Object API -eq 'OK').Count
$hubApiOk = ($hubApi -eq 'OK')

$containers = @(& docker ps --format '{{.Names}}')
$appNames = @($containers | Where-Object { $_ -match '-app$' })
$dbNames = @($containers | Where-Object { $_ -match '-postgres$' })
$appHealthy = 0; $dbHealthy = 0; $secure = 0; $persistent = 0
foreach ($name in $appNames) {
    $health = & docker inspect --format '{{.State.Health.Status}}' $name 2>$null
    if ($health -eq 'healthy') { $appHealthy++ }
    $user = & docker inspect --format '{{.Config.User}}' $name 2>$null
    $readonly = & docker inspect --format '{{.HostConfig.ReadonlyRootfs}}' $name 2>$null
    $caps = & docker inspect --format '{{json .HostConfig.CapDrop}}' $name 2>$null
    $security = & docker inspect --format '{{json .HostConfig.SecurityOpt}}' $name 2>$null
    if ($user -eq 'node' -and $readonly -eq 'true' -and $caps -match 'ALL' -and $security -match 'no-new-privileges') { $secure++ }
}
foreach ($name in $dbNames) {
    $health = & docker inspect --format '{{.State.Health.Status}}' $name 2>$null
    if ($health -eq 'healthy') { $dbHealthy++ }
    $mountsJson = & docker inspect --format '{{json .Mounts}}' $name 2>$null
    try {
        $mounts = $mountsJson | ConvertFrom-Json
        if (@($mounts | Where-Object { $_.Type -eq 'volume' -and $_.Destination -eq '/var/lib/postgresql/data' -and $_.Name }).Count -gt 0) { $persistent++ }
    } catch {}
}
Write-Host "HTTP=$httpOk/21 APP_API=$apiOk/20 HUB_API=$hubApi APP_HEALTHY=$appHealthy/20 DB_HEALTHY=$dbHealthy/20 APP_HARDENING=$secure/20 DB_VOLUMES=$persistent/20"
$failed = ($httpOk -ne 21 -or $apiOk -ne 20 -or -not $hubApiOk -or $appHealthy -ne 20 -or $dbHealthy -ne 20 -or $secure -ne 20 -or $persistent -ne 20)
if ($failed) { Write-Error 'Verificação NEXORA encontrou pendências.'; exit 1 }
Write-Host 'VERIFICAÇÃO COMPLETA: PASSOU' -ForegroundColor Green
Write-Host 'Acesso local: http://127.0.0.1:8785' -ForegroundColor Cyan