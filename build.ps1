$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot

function Assert-Command($name, $message) {
    if (-not (Get-Command $name -ErrorAction SilentlyContinue)) {
        throw $message
    }
}

Assert-Command "go" "Go tidak ditemukan. Install Go dari https://go.dev/dl/ lalu buka terminal baru."
Assert-Command "npm.cmd" "Node.js/npm tidak ditemukan. Install Node.js dari https://nodejs.org/ lalu buka terminal baru."

Write-Host "1/3 Menyiapkan frontend..." -ForegroundColor Cyan
Push-Location frontend
try {
    if (-not (Test-Path "node_modules")) {
        Write-Host "Menginstall dependency frontend..." -ForegroundColor Cyan
        & npm.cmd install
        if ($LASTEXITCODE -ne 0) { throw "npm install gagal." }
    }
    & npm.cmd run build
    if ($LASTEXITCODE -ne 0) { throw "Build frontend gagal." }
} finally {
    Pop-Location
}

Write-Host "2/3 Membangun aplikasi..." -ForegroundColor Cyan
go build -trimpath -ldflags "-s -w" -o "RekapKas.exe" .
if ($LASTEXITCODE -ne 0) { throw "Build aplikasi gagal." }

Write-Host "3/3 Selesai!" -ForegroundColor Green
Write-Host ""
Write-Host "Jalankan aplikasi dengan double-click: RekapKas.exe" -ForegroundColor Green
Write-Host "Atau jalankan: start.bat" -ForegroundColor Green
