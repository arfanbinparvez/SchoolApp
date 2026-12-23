$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
Add-Type -AssemblyName System.IO.Compression.FileSystem

$desktopRoot = Split-Path -Parent $PSScriptRoot
$workspaceRoot = Split-Path -Parent $desktopRoot
$runtimeRoot = Join-Path $workspaceRoot 'runtime'
$downloadsRoot = Join-Path $runtimeRoot 'downloads'
$frontendRoot = Join-Path $workspaceRoot 'frontend'
$backendRoot = Join-Path $workspaceRoot 'backend'
$stageRoot = Join-Path $desktopRoot 'packaging\resources'
$javaRuntime = Join-Path $runtimeRoot 'jre'
$postgresRuntime = Join-Path $runtimeRoot 'pgsql'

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

function Get-OfficialArchive {
    param(
        [Parameter(Mandatory = $true)][string]$Uri,
        [Parameter(Mandatory = $true)][string]$Destination
    )

    if ((Test-Path $Destination) -and (Get-Item $Destination).Length -gt 1024) {
        Write-Host "Using cached $([IO.Path]::GetFileName($Destination)) ..."
        return
    }
    if (Test-Path $Destination) { Remove-Item -Path $Destination -Force }
    Write-Host "Downloading $([IO.Path]::GetFileName($Destination)) ..."
    Invoke-WebRequest -Uri $Uri -OutFile $Destination
}

New-Item -ItemType Directory -Force -Path $runtimeRoot | Out-Null
New-Item -ItemType Directory -Force -Path $downloadsRoot | Out-Null
$tempRoot = Join-Path ([IO.Path]::GetTempPath()) "schoolapp-runtime-$PID"
New-Item -ItemType Directory -Force -Path $tempRoot | Out-Null

try {
    if (-not (Test-Path (Join-Path $javaRuntime 'bin\java.exe'))) {
        $javaArchive = Join-Path $downloadsRoot 'temurin-jre-21.zip'
        $javaExtract = Join-Path $tempRoot 'temurin-jre'
        Get-OfficialArchive `
            -Uri 'https://api.adoptium.net/v3/binary/latest/21/ga/windows/x64/jre/hotspot/normal/eclipse' `
            -Destination $javaArchive
        [System.IO.Compression.ZipFile]::ExtractToDirectory($javaArchive, $javaExtract)

        $javaExe = Get-ChildItem -Path $javaExtract -Filter java.exe -File -Recurse | Select-Object -First 1
        if (-not $javaExe) { throw 'The downloaded Temurin archive did not contain java.exe.' }
        $javaHome = Split-Path -Parent (Split-Path -Parent $javaExe.FullName)
        New-Item -ItemType Directory -Force -Path $javaRuntime | Out-Null
        Copy-Item -Path (Join-Path $javaHome '*') -Destination $javaRuntime -Recurse -Force
    }

    if (-not (Test-Path (Join-Path $postgresRuntime 'bin\pg_ctl.exe'))) {
        $postgresArchive = Join-Path $downloadsRoot 'postgresql-18.2-1-windows-x64-binaries.zip'
        $postgresExtract = Join-Path $tempRoot 'postgresql'
        Get-OfficialArchive `
            -Uri 'https://get.enterprisedb.com/postgresql/postgresql-18.2-1-windows-x64-binaries.zip' `
            -Destination $postgresArchive
        [System.IO.Compression.ZipFile]::ExtractToDirectory($postgresArchive, $postgresExtract)

        $pgCtl = Get-ChildItem -Path $postgresExtract -Filter pg_ctl.exe -File -Recurse | Select-Object -First 1
        if (-not $pgCtl) { throw 'The downloaded PostgreSQL archive did not contain pg_ctl.exe.' }
        $postgresHome = Split-Path -Parent (Split-Path -Parent $pgCtl.FullName)
        foreach ($directory in @('bin', 'lib', 'share')) {
            $source = Join-Path $postgresHome $directory
            if (-not (Test-Path $source)) { throw "PostgreSQL runtime is missing its $directory directory." }
        }

        New-Item -ItemType Directory -Force -Path $postgresRuntime | Out-Null
        foreach ($directory in @('bin', 'lib', 'share')) {
            Copy-Item -Path (Join-Path $postgresHome $directory) -Destination $postgresRuntime -Recurse -Force
        }
        foreach ($licenseFile in @('LICENSE', 'COPYRIGHT', 'README')) {
            $source = Join-Path $postgresHome $licenseFile
            if (Test-Path $source) {
                Copy-Item -Path $source -Destination $postgresRuntime -Force
            }
        }
        Get-ChildItem -Path $postgresRuntime -Recurse -File -Include '*.pdb', '*.lib', '*.a' |
            Remove-Item -Force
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
    $stageRuntime = Join-Path $stageRoot 'runtime'
    New-Item -ItemType Directory -Force -Path $stageBackend, $stageFrontend, $stageRuntime | Out-Null

    Copy-Item -Path $jar -Destination (Join-Path $stageBackend 'api.jar') -Force
    Copy-Item -Path (Join-Path $frontendRoot 'dist') -Destination $stageFrontend -Recurse -Force
    Copy-Item -Path $javaRuntime -Destination $stageRuntime -Recurse -Force
    Copy-Item -Path $postgresRuntime -Destination $stageRuntime -Recurse -Force

    Write-Host 'Installer payload prepared.'
}
finally {
    if (Test-Path $tempRoot) { Remove-Item -Path $tempRoot -Recurse -Force }
}