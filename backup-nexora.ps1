$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$backupRoot = Join-Path $root '_backups'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$destination = Join-Path $backupRoot $stamp
New-Item -ItemType Directory -Path $destination -Force | Out-Null
$projects = @(Get-ChildItem -LiteralPath $root -Directory | Where-Object {
    $_.Name -ne 'NEXORA-Portfolio' -and
    (Test-Path (Join-Path $_.FullName 'docker-compose.yml')) -and
    (Test-Path (Join-Path $_.FullName 'server.js'))
})
if ($projects.Count -ne 20) { throw "Esperadas 20 bases; encontradas $($projects.Count)." }

$manifest = @()
foreach ($project in $projects) {
    $compose = [IO.File]::ReadAllText((Join-Path $project.FullName 'docker-compose.yml'), [Text.Encoding]::UTF8)
    $container = [regex]::Match($compose, '(?m)^\s+container_name:\s*(\S+)').Groups[1].Value
    $database = [regex]::Match($compose, '(?m)^\s+POSTGRES_DB:\s*(\S+)').Groups[1].Value
    $user = [regex]::Match($compose, '(?m)^\s+POSTGRES_USER:\s*(\S+)').Groups[1].Value
    if (!$container -or !$database -or !$user) { throw "Configuração de banco inválida: $($project.Name)" }

    $slug = $project.Name.ToLowerInvariant() -replace '[^a-z0-9]+', '-'
    $dump = Join-Path $destination ($slug + '.dump')
    $process = New-Object System.Diagnostics.Process
    $process.StartInfo.FileName = 'docker.exe'
    $process.StartInfo.Arguments = "exec $container pg_dump -Fc -U $user -d $database"
    $process.StartInfo.UseShellExecute = $false
    $process.StartInfo.CreateNoWindow = $true
    $process.StartInfo.RedirectStandardOutput = $true
    $process.StartInfo.RedirectStandardError = $true
    if (!$process.Start()) { throw "Não foi possível iniciar pg_dump: $($project.Name)" }
    $stream = [IO.File]::Create($dump)
    try { $process.StandardOutput.BaseStream.CopyTo($stream) } finally { $stream.Dispose() }
    $stderr = $process.StandardError.ReadToEnd()
    $process.WaitForExit()
    if ($process.ExitCode -ne 0) { throw "pg_dump falhou em $($project.Name): $stderr" }

    $bytes = [IO.File]::ReadAllBytes($dump)
    if ($bytes.Length -lt 5 -or [Text.Encoding]::ASCII.GetString($bytes, 0, 5) -ne 'PGDMP') {
        throw "Dump PostgreSQL inválido: $($project.Name)"
    }
    $hash = (Get-FileHash -LiteralPath $dump -Algorithm SHA256).Hash
    $manifest += [pscustomobject]@{
        application = $project.Name
        database = $database
        file = [IO.Path]::GetFileName($dump)
        bytes = $bytes.Length
        sha256 = $hash
        format = 'PostgreSQL custom'
    }
    Write-Host "BACKUP OK $($project.Name) ($($bytes.Length) bytes)" -ForegroundColor Green
}

$sourceArchive = Join-Path $destination 'NEXORA-source.zip'
$tarArgs = @('-a','-c','-f',$sourceArchive,'--exclude=node_modules','--exclude=_backups','--exclude=backups','--exclude=.git','-C',$root,'.')
& tar.exe @tarArgs
if ($LASTEXITCODE -ne 0) { throw 'Falha ao arquivar os arquivos do projeto.' }

$report = [pscustomobject]@{
    createdAt = (Get-Date).ToString('o')
    databaseCount = $manifest.Count
    databases = $manifest
    sourceArchive = [IO.Path]::GetFileName($sourceArchive)
    sourceArchiveBytes = (Get-Item $sourceArchive).Length
}
$report | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $destination 'manifest.json') -Encoding UTF8
Write-Host "BACKUP COMPLETO: $destination" -ForegroundColor Cyan
Write-Host "Bancos: $($manifest.Count)/20; código e configurações arquivados." -ForegroundColor Green