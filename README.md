# Rekap Kas

Merekap uang masuk dan keluar menjadi laporan akhir yang rapi dan siap cetak
(PDF). Data disimpan di **MySQL lokal**, jadi tidak perlu koneksi internet.

## Fitur

- Membuat beberapa laporan, misalnya per bulan atau per keperluan.
- Mencatat uang masuk dan uang keluar beserta tanggal dan keterangan.
- Mengubah atau menghapus transaksi.
- Saldo berjalan dan total masuk/keluar dihitung otomatis.
- Mengunduh laporan dalam bentuk PDF yang rapi.

## Kebutuhan

- **Go** 1.26 atau lebih baru — <https://go.dev/dl/>
- **Node.js** 20 atau lebih baru (termasuk npm) — <https://nodejs.org/>
- **MySQL** 8 yang sedang berjalan — bisa dari
  [MySQL Community Server](https://dev.mysql.com/downloads/mysql/), XAMPP,
  Laragon, atau sejenisnya.

> File `RekapKas.exe` **tidak disimpan di repository**. Build sendiri sekali di
> komputer Anda dengan panduan di bawah.

## Build dari Source (Windows)

### 1. Clone repository

```bat
git clone https://github.com/danialicahyadii/rekap-kas.git
cd rekap-kas
```

### 2. Siapkan konfigurasi MySQL

Copy contoh konfigurasi, lalu sesuaikan dengan MySQL di komputer Anda:

```bat
copy config.example.bat config.bat
notepad config.bat
```

Isi `config.bat`:

```bat
set "DB_HOST=127.0.0.1"
set "DB_PORT=3306"
set "DB_USER=root"
set "DB_PASS=password_anda"
set "DB_NAME=rekap-kas"
```

`config.bat` hanya dipakai di komputer Anda dan **tidak ikut di-commit**
(sudah masuk `.gitignore`).

### 3. Build aplikasi

Double-click **`build.bat`**, atau jalankan dari terminal:

```bat
build.bat
```

Script ini akan:

1. Menginstall dependency frontend (jika `node_modules` belum ada).
2. Build frontend ke `frontend/dist`.
3. Build aplikasi Go menjadi **`RekapKas.exe`** dengan frontend tertanam di
   dalamnya.

Setelah selesai, akan muncul file `RekapKas.exe` di folder utama.

### 4. Jalankan aplikasi

Double-click **`start.bat`** atau **`RekapKas.exe`**.

Browser akan terbuka otomatis di `http://localhost:8080`. Tutup jendela
console untuk mematikan aplikasi.

## Build Manual (tanpa `build.bat`)

Jika ingin menjalankan perintahnya satu per satu:

```bat
cd frontend
npm install
npm run build
cd ..

go build -trimpath -ldflags "-s -w" -o RekapKas.exe .
```

Frontend **harus dibuild lebih dulu** karena hasilnya (`frontend/dist`)
ditanam ke dalam executable. Jika folder `frontend/dist` belum ada, perintah
`go build` akan gagal.

Untuk Linux/macOS, perintah build-nya sama, hanya nama output yang berbeda:

```bash
cd frontend && npm install && npm run build && cd ..
go build -trimpath -ldflags "-s -w" -o rekap-kas .
```

## Konfigurasi MySQL

Nilai bawaan jika `config.bat` tidak ada:

| Pengaturan | Nilai       |
| ---------- | ----------- |
| Host       | `127.0.0.1` |
| Port       | `3306`      |
| User       | `root`      |
| Password   | *(kosong)*  |
| Database   | `rekap-kas` |

Database akan **dibuat otomatis** jika belum ada. Jika password MySQL
berbeda, isi `DB_PASS` di `config.bat`.

Jika user MySQL tidak punya izin membuat database, buat manual:

```sql
CREATE DATABASE `rekap-kas`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;
```

## Database & Migration

File migration SQL ada di folder **`migrations/`** dan ikut ditanam ke dalam
`RekapKas.exe` (memakai [Goose](https://github.com/pressly/goose)). Saat
aplikasi dijalankan, migration yang belum pernah dijalankan akan dieksekusi
otomatis, jadi tidak perlu membuat tabel secara manual.

Riwayat migration disimpan di tabel `goose_db_version` di database
`rekap-kas`.

Untuk menambah perubahan struktur database, buat file baru dengan nomor
berikutnya, misalnya `migrations/00002_tambah_kolom.sql`:

```sql
-- +goose Up
ALTER TABLE reports ADD COLUMN catatan VARCHAR(255) NULL;

-- +goose Down
ALTER TABLE reports DROP COLUMN catatan;
```

Setelah itu build ulang aplikasi dengan `build.bat`.

## Cara Pakai

1. Pastikan MySQL sudah berjalan.
2. Double-click **`start.bat`**.
3. Browser akan terbuka otomatis di `http://localhost:8080`.
4. Buat laporan, lalu tambahkan transaksi di dalamnya.
5. Untuk mengunduh PDF, buka laporan lalu klik **Download PDF**.
6. Saat selesai, tutup jendela hitam (console) untuk mematikan aplikasi.

> Jangan menutup jendela hitam selama aplikasi masih dipakai.

## Mode Pengembangan

Jalankan **`dev.bat`**, lalu buka `http://localhost:5173`.

Atau jalankan manual di dua terminal:

```bash
# Terminal 1 - backend
go run .

# Terminal 2 - frontend
cd frontend
npm run dev
```

Frontend memakai Vite dan otomatis meneruskan request `/api` ke backend di
port `8080`.

> Jika baru pertama kali clone, build frontend sekali dulu
> (`cd frontend && npm install && npm run build`) supaya folder
> `frontend/dist` tersedia sebelum menjalankan `dev.bat`.

## Backup Data

Backup database dengan MySQL, misalnya:

```bash
mysqldump -u root -p rekap-kas > backup-rekap-kas.sql
```

Restore:

```bash
mysql -u root -p rekap-kas < backup-rekap-kas.sql
```

Bisa juga memakai MySQL Workbench: klik kanan database `rekap-kas` →
**Data Export**.

## Teknologi

- Backend: Go, Gin, GORM, MySQL, Goose (migration)
- Frontend: React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui
- PDF: jsPDF + jspdf-autotable

## Struktur Singkat

```
main.go                  Backend + server frontend (embed)
config.example.bat       Contoh pengaturan koneksi MySQL
config.bat               Pengaturan lokal (tidak di-commit)
migrations/              File migration SQL (dijalankan otomatis)
frontend/                Source React
frontend/dist/           Hasil build frontend (ditanam ke exe)
build.bat / build.ps1    Build frontend + exe
start.bat                Menjalankan aplikasi
dev.bat                  Menjalankan mode pengembangan
```

## Troubleshooting Build

- **`go` tidak ditemukan** — install Go, lalu tutup dan buka kembali terminal
  agar `PATH` terbarui.
- **`npm` tidak ditemukan** — install Node.js dari <https://nodejs.org/>.
- **`npm.ps1 cannot be loaded`** — jalankan lewat `build.bat` (script ini
  memakai `-ExecutionPolicy Bypass`), bukan langsung dari PowerShell.
- **`pattern all:frontend/dist: no matching files found`** — build frontend
  dulu dengan `cd frontend && npm install && npm run build`.
- **Gagal koneksi MySQL** — pastikan MySQL berjalan dan `DB_HOST`, `DB_PORT`,
  `DB_USER`, `DB_PASS` di `config.bat` sudah benar.
- **Port 8080 sudah dipakai** — jalankan dengan port lain:
  ```bat
  set PORT=8081
  RekapKas.exe
  ```
