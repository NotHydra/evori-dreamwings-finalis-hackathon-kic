# Sistem Monitoring Fuel Ratio

Sistem Monitoring Fuel Ratio untuk Kideco Innovation Challenge 2026. Aplikasi ini memantau Fuel Ratio (`L/BCM`) pada aktivitas Loading, Hauling, Supporting, dan Dewatering, serta menyediakan analitik, ingest data, review alias unit, forecasting, dan insight.

Project terdiri dari:

- `web/` — frontend React 19 + Vite + TypeScript.
- `server/` — REST API NestJS + TypeScript + PostgreSQL.
- `inference-server/` — service FastAPI opsional untuk model alias ranking dan forecasting.
- `design-system/` — token dan aturan visual aplikasi.
- `docs/` — dokumentasi domain, formula, desain sistem, dan test specification.

## Prasyarat

Pilih prasyarat sesuai cara menjalankan aplikasi:

- Node.js 24 dan npm untuk frontend/backend.
- Docker Desktop atau Docker Engine + Docker Compose untuk menjalankan stack lengkap.
- Python 3.12 hanya jika ingin menjalankan `inference-server` secara lokal.
- PostgreSQL 16 jika backend dijalankan tanpa Docker.

Package manager yang digunakan adalah **npm**. Jalankan perintah dari folder yang disebutkan pada setiap bagian.

## Cara tercepat: jalankan frontend dengan mock data

Mode ini tidak membutuhkan database atau backend. Fixture disediakan di dalam frontend.

```bash
cd web
cp .env.example .env.local
npm ci
npm run dev
```

Buka <http://localhost:5173>.

Default `web/.env.local` menggunakan:

```env
VITE_API_MODE=mock
```

Untuk menghentikan server development, tekan `Ctrl+C`.

## Menjalankan backend secara lokal

### 1. Siapkan PostgreSQL

Cara praktisnya adalah menjalankan database saja melalui Docker Compose dari root project:

```bash
cp .env.example .env
```

Isi setidaknya `DB_PASSWORD` di `.env`, lalu jalankan:

```bash
docker compose up -d db
```

### 2. Siapkan environment backend

Backend membaca file `.env` dari folder `server/` saat dijalankan secara lokal. Salin template root tersebut:

```bash
cp .env.example server/.env
```

Edit `server/.env` dan isi nilai wajib berikut:

```env
DATABASE_URL=postgres://kideco:<DB_PASSWORD>@localhost:5432/kideco_fr
JWT_ACCESS_SECRET=<secret-acak-untuk-access-token>
JWT_REFRESH_SECRET=<secret-acak-untuk-refresh-token>
CORS_ORIGINS=http://localhost:5173
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=<password-admin>
```

Jangan memasukkan secret ke Git atau ke file environment frontend. `ANTHROPIC_API_KEY` bersifat opsional; tanpa key tersebut, insight tetap dapat menggunakan rule-based fallback.

### 3. Install, migrasi, seed, dan jalankan API

```bash
cd server
npm ci
npm run migration:run
npm run seed
npm run start:dev
```

API tersedia di <http://localhost:3000/api/v1>.

Health check:

```bash
curl http://localhost:3000/health/live
curl http://localhost:3000/health/ready
```

`npm run seed` bersifat idempotent. Dataset demo bersifat opt-in:

```bash
SEED_DEMO=true npm run seed
```

### 4. Hubungkan frontend ke API

Jika backend sudah berjalan, ubah `web/.env.local` menjadi:

```env
VITE_API_MODE=live
VITE_API_BASE_URL=http://localhost:3000/api/v1
```

Kemudian jalankan frontend:

```bash
cd web
npm ci
npm run dev
```

## Menjalankan seluruh stack dengan Docker Compose

Docker Compose menyediakan PostgreSQL, API, inference service, dan web server. Untuk penggunaan standar tanpa model inference, jalankan database, API, dan web server. Buat `.env` di root terlebih dahulu dan isi minimal `DB_PASSWORD`, kredensial JWT, serta akun admin:

```bash
cp .env.example .env
```

Contoh nilai penting di `.env`:

```env
DB_PASSWORD=<password-database>
JWT_ACCESS_SECRET=<secret-access>
JWT_REFRESH_SECRET=<secret-refresh>
CORS_ORIGINS=http://localhost:5173
SEED_ADMIN_EMAIL=admin@example.com
SEED_ADMIN_PASSWORD=<password-admin>
```

Jalankan migrasi, seed, lalu service utama:

```bash
docker compose up -d db
docker compose run --build --rm server npm run migration:run
docker compose run --rm -e SEED_DEMO=true server npm run seed
docker compose up -d --build server web
```

Akses:

- Web: <http://localhost:5173>
- API: <http://localhost:3000/api/v1>
- API live health: <http://localhost:3000/health/live>
- API ready health: <http://localhost:3000/health/ready>

Perintah umum:

```bash
docker compose ps
docker compose logs -f server
docker compose down
```

Inference service membutuhkan artifact model jika fitur inference diaktifkan. Untuk penggunaan standar, biarkan `INFERENCE_ENABLED=false`. Konfigurasi artifact dan Google Drive tersedia di `.env.example` dan dokumentasi deployment.

Jika artifact inference sudah dikonfigurasi dan ingin menjalankan semua service:

```bash
docker compose up -d --build
```

## Menjalankan inference-server secara lokal (opsional)

```bash
cd inference-server
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
INFERENCE_API_TOKEN=<token-yang-sama-dengan-backend> uvicorn app.main:app --reload --host 0.0.0.0 --port 8001
```

Kemudian konfigurasi backend:

```env
INFERENCE_ENABLED=true
INFERENCE_SERVER_URL=http://localhost:8001
INFERENCE_SERVER_TOKEN=<token-yang-sama-dengan-inference-api-token>
```

Service ini memerlukan artifact alias dan forecast yang valid agar endpoint readiness dan prediksi siap digunakan.

## Perintah development dan quality check

Frontend (`web/`):

```bash
npm run dev
npm run build
npm run lint
npm run test
npm run check
```

Backend (`server/`):

```bash
npm run start:dev
npm run build
npm run lint
npm run test
npm run test:e2e
npm run check
```

`npm run check` menjalankan formatter check, lint, TypeScript check, dan test. Jalankan perintah tersebut sebelum menyerahkan perubahan.

## Struktur dokumentasi

Mulai dari dokumen berikut:

- [`AGENTS.md`](AGENTS.md) — aturan repository dan panduan contributor.
- [`docs/02_FUEL_RATIO_CALCULATION.md`](docs/02_FUEL_RATIO_CALCULATION.md) — sumber kebenaran formula dan angka.
- [`docs/system-design/00-README.md`](docs/system-design/00-README.md) — indeks dan urutan baca dokumen desain.
- [`docs/system-design/12-deployment-and-configuration.md`](docs/system-design/12-deployment-and-configuration.md) — konfigurasi deployment dan demo runbook.
- [`server/AGENTS.md`](server/AGENTS.md) — aturan khusus backend.

Perhitungan Fuel Ratio hanya boleh berasal dari calculation engine. Data yang tidak valid atau tidak dapat dihitung harus muncul sebagai exception; jangan menggantinya secara diam-diam dengan `0` atau nilai tebakan.

## Catatan keamanan dan version control

- Jangan commit `.env`, `.env.local`, credential database, JWT secret, API key, atau service-account file.
- Jangan menaruh secret server di variabel `VITE_*` karena variabel tersebut masuk ke browser bundle.
- Operasi Git dan GitHub dilakukan oleh maintainer sesuai instruksi repository.
