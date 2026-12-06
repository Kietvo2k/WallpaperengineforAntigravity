# 1-Click Fallback & Restore Script for Antigravity Custom Theme Studio
# Restores pre-Wallpaper-Engine binaries, dist payload, and theme_config.json safely.
param(
    [switch]$FullUninstall
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$BakDir = Join-Path $Root ".backup_pre_we"

Write-Host "[1/4] Stopping running agy-theme-daemon..." -ForegroundColor Cyan
Get-Process -Name "agy-theme-daemon" -ErrorAction SilentlyContinue | Stop-Process -Force -ErrorAction SilentlyContinue
Start-Sleep -Milliseconds 400

if ($FullUninstall) {
    Write-Host "[2/4] Running full uninstall (reverting Antigravity to stock UI)..." -ForegroundColor Yellow
    $exe = Join-Path $Root "target\release\agy-theme.exe"
    if (-not (Test-Path $exe)) { $exe = Join-Path $BakDir "release\agy-theme.exe" }
    if (Test-Path $exe) {
        & $exe uninstall
    }
    Write-Host "Done: Antigravity reverted to stock appearance." -ForegroundColor Green
    exit 0
}

if (-not (Test-Path $BakDir)) {
    Write-Error "Backup folder not found at $BakDir. Use -FullUninstall to revert Antigravity to stock UI."
    exit 1
}

Write-Host "[2/4] Restoring theme_config.json and dist/..." -ForegroundColor Cyan
Copy-Item (Join-Path $BakDir "theme_config.json") (Join-Path $Root "theme_config.json") -Force
if (Test-Path (Join-Path $BakDir "dist")) {
    Copy-Item (Join-Path $BakDir "dist\*") (Join-Path $Root "dist\") -Recurse -Force
}

Write-Host "[3/4] Restoring pre-upgrade binaries..." -ForegroundColor Cyan
if (Test-Path (Join-Path $BakDir "release\agy-theme.exe")) {
    Copy-Item (Join-Path $BakDir "release\agy-theme.exe") (Join-Path $Root "target\release\agy-theme.exe") -Force
}
if (Test-Path (Join-Path $BakDir "release\agy-theme-daemon.exe")) {
    Copy-Item (Join-Path $BakDir "release\agy-theme-daemon.exe") (Join-Path $Root "target\release\agy-theme-daemon.exe") -Force
}

Write-Host "[4/4] Restarting agy-theme-daemon..." -ForegroundColor Cyan
$themeExe = Join-Path $Root "target\release\agy-theme.exe"
if (Test-Path $themeExe) {
    & $themeExe start
    & $themeExe status
}
Write-Host "Restore completed successfully." -ForegroundColor Green
