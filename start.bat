@echo off
cd /d "%~dp0"
if exist "config.bat" call "config.bat"
if not exist "RekapKas.exe" (
    echo Aplikasi belum dibangun.
    echo Jalankan build.bat terlebih dahulu.
    echo.
    pause
    exit /b 1
)

echo Menjalankan Rekap Kas...
echo Browser akan terbuka otomatis.
echo Tutup jendela ini untuk mematikan aplikasi.
echo.

"RekapKas.exe"
if errorlevel 1 (
    echo.
    echo Aplikasi berhenti. Periksa pesan error di atas.
    pause
)
