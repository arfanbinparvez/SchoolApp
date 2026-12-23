$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$desktopRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $desktopRoot
$frontendRoot = Join-Path $workspaceRoot 'frontend'
$backendRoot = Join-Path $workspaceRoot 'backend'
$stageRoot = Join-Path $desktopRoot 'packaging\resources'

function Invoke-Checked {
    param(
        [Parameter(Mandatory = $true)][string]$Command,
        [Parameter(Mandatory = $true)][string[]]$Arguments
    )

    & $Command @Arguments
    if ($LASTEXITCODE -ne 0) {
        throw "Command failed with exit code ${LASTEXITCODE}: $Command $($Arguments -join ' ')"
    }
}

    Write-Host 'Building the production frontend ...'
    Invoke-Checked -Command 'npm.cmd' -Arguments @('--prefix', $frontendRoot, 'run', 'build')

    Write-Host 'Packaging the Spring Boot backend ...'
    Invoke-Checked `
        -Command (Join-Path $backendRoot 'mvnw.cmd') `
        -Arguments @('-f', (Join-Path $backendRoot 'pom.xml'), '-DskipTests', 'package')

    $jar = Join-Path $backendRoot 'target\api-0.0.1-SNAPSHOT.jar'
    if (-not (Test-Path $jar)) { throw "Spring Boot jar was not created: $jar" }
    if (-not (Test-Path (Join-Path $frontendRoot 'dist\index.html'))) {
        throw 'The production frontend build was not created.'
    }

    if (Test-Path $stageRoot) { Remove-Item -Path $stageRoot -Recurse -Force }
    $stageBackend = Join-Path $stageRoot 'backend'
    $stageFrontend = Join-Path $stageRoot 'frontend'
    New-Item -ItemType Directory -Force -Path $stageBackend, $stageFrontend | Out-Null

    Copy-Item -Path $jar -Destination (Join-Path $stageBackend 'api.jar') -Force
    Copy-Item -Path (Join-Path $frontendRoot 'dist') -Destination $stageFrontend -Recurse -Force
    $envFile = Join-Path $backendRoot '.env'
    if (Test-Path $envFile) {
        Copy-Item -Path $envFile -Destination (Join-Path $stageBackend '.env') -Force
        Write-Warning 'The local backend/.env credentials are included in this local installer. Do not share the installer.'
    } else {
        Write-Warning 'No backend/.env found. The installed app will use its default local database settings.'
    }

    Write-Host 'Installer payload prepared (locally installed Java/PostgreSQL are used; no portable runtimes are bundled).'
