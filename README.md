# Sistem Monitoring Fuel Ratio

Sistem internal untuk memantau **Fuel Ratio** konsumsi solar pada operasi tambang overburden, diukur dalam liter per Bank Cubic Meter (`L/BCM`). Aplikasi ini membantu Kideco membandingkan realisasi antar kontraktor, aktivitas operasional, dan Standar Parameter Operasional (SPO) secara konsisten serta dapat diaudit.

Proyek ini dikembangkan oleh **Evori Dreamwings** untuk **Kideco Innovation Challenge (KIC) 2026**, kategori Hackathon, babak final onsite.

## Latar belakang

Forecast Fuel Ratio operasional tahun 2026 berada 17% di atas rencana tahunan. Kondisi ini berisiko meningkatkan klaim konsumsi bahan bakar dari kontraktor. Analisis awal mengidentifikasi dua faktor utama: produktivitas alat produksi yang berada di bawah rencana dan populasi alat supporting serta dewatering yang tinggi.

Sistem ini menggantikan proses spreadsheet yang rentan terhadap kesalahan perhitungan, data unit tidak konsisten, dan kegagalan yang tidak terlihat.

## Tujuan

- Memantau Fuel Ratio multi-kontraktor berdasarkan aktivitas Loading, Hauling, Supporting, dan Dewatering.
- Membandingkan Fuel Ratio aktual terhadap baseline SPO dan target produksi.
- Menampilkan penyimpangan melalui tiga pengungkit manajemen: produktivitas, populasi unit, serta konsumsi bahan bakar per jam.
- Menangani data unit yang tidak valid sebagai exception yang terlihat, bukan nilai nol.
- Menyediakan jejak audit untuk data mentah, keputusan pemetaan unit, dan hasil perhitungan.

## Status proyek

Frontend React telah tersedia dan dapat dijalankan dengan data mock. Halaman dashboard, kontraktor, aktivitas, ingest, review, SPO, analitik, referensi, dan pengaturan telah terhubung ke lapisan data mock.

Backend NestJS dan PostgreSQL masih berada pada tahap rancangan. Spesifikasi arsitektur, model data, pipeline ingest, kontrak API, keamanan, dan pengujian tersedia di direktori [`docs/system-design`](docs/system-design/00-README.md).

## Fitur utama

- Dashboard ringkasan Fuel Ratio dan tren realisasi terhadap baseline.
- Perbandingan performa antar kontraktor dan aktivitas operasional.
- Ingest data melalui unggah spreadsheet dan entri manual pada mode demo.
- Review exception dan resolusi alias nama unit.
- Monitoring SPO, baseline, dan atribusi penyimpangan.
- Analitik fuel, emisi, biaya, forecast, serta opsi penyelesaian gap produktivitas.
- Pengaturan data referensi dan akses berbasis peran untuk Admin serta Operator/Analis.

## Arsitektur target

```mermaid
flowchart LR
  C["Kontraktor"] -->|"Data per shift"| O["Operator/Analis"]
  O -->|"Impor dan koreksi"| W["Web App\nReact + Vite"]
  A["Admin"] -->|"SPO, rencana, referensi"| W
  W -->|"REST API"| S["Server\nNestJS"]
  S --> E["Calculation Engine"]
  S --> P[("PostgreSQL")]
  E --> W
```

Calculation engine adalah satu-satunya sumber angka yang ditampilkan kepada pengguna. Model bahasa, bila digunakan untuk insight, hanya boleh menjelaskan angka yang telah dihasilkan engine.

## Teknologi

| Layer | Teknologi |
| --- | --- |
| Frontend | React 19, Vite, TypeScript |
| UI | Tailwind CSS v4, shadcn/ui, Base UI |
| Data fetching | TanStack Query |
| Visualisasi | Recharts |
| Validasi | Zod |
| Backend target | NestJS dan TypeScript |
| Database target | PostgreSQL |

## Menjalankan frontend

Prasyarat: Node.js dan npm.

```powershell
Set-Location web
npm install
Copy-Item .env.example .env.local
npm run dev
```

Buka `http://localhost:5173` setelah server Vite berjalan. Secara default aplikasi memakai mode `mock`, sehingga dapat digunakan tanpa backend.

Untuk menjalankan pemeriksaan kualitas kode:

```powershell
Set-Location web
npm run check
```

## Konfigurasi lingkungan

Buat `web/.env.local` dari `web/.env.example`.

```env
VITE_API_BASE_URL=http://localhost:3000/api/v1
VITE_API_MODE=mock
```

Gunakan `VITE_API_MODE=live` ketika backend tersedia. Hanya variabel yang diawali `VITE_` yang dapat diakses browser, sehingga rahasia aplikasi tidak boleh disimpan di file ini.

## Perintah yang tersedia

Jalankan dari direktori `web/`.

| Perintah | Kegunaan |
| --- | --- |
| `npm run dev` | Menjalankan server pengembangan Vite |
| `npm run build` | Memeriksa TypeScript dan membuat build produksi |
| `npm run lint` | Menjalankan ESLint |
| `npm run format:check` | Memeriksa format Prettier |
| `npm run test` | Menjalankan pengujian Vitest |
| `npm run check` | Menjalankan pemeriksaan format, lint, tipe, dan tes |
| `npm run preview` | Menjalankan pratinjau build produksi |

## Struktur repository

```text
.
├── design-system/   Kontrak visual, token, dan aturan penggunaan UI
├── docs/            Studi kasus, model Fuel Ratio tervalidasi, dan rancangan sistem
├── server/          Rancangan dan panduan backend NestJS
└── web/             Aplikasi frontend React
```

## Prinsip perhitungan dan data

- Fuel Ratio dihitung pada overburden, bukan produksi batubara.
- Denominator target produksi adalah **86.930.000 BCM**. Faktor `1.05` pada workbook sumber adalah kesalahan penulisan yang telah dikonfirmasi.
- Nilai yang tidak dapat dihitung harus bernilai `null`, bukan `0`.
- Data unit yang tidak dapat dipetakan atau divalidasi harus muncul sebagai exception.
- Detail formula, konstanta, nilai golden, dan daftar defect workbook berada di [`docs/02_FUEL_RATIO_CALCULATION.md`](docs/02_FUEL_RATIO_CALCULATION.md).

## Dokumentasi

- [Studi kasus](docs/00_CASE_STUDY.md)
- [Model perhitungan Fuel Ratio tervalidasi](docs/02_FUEL_RATIO_CALCULATION.md)
- [Referensi konsumsi bahan bakar](docs/03_REFERENCE_FUEL_CONSUMPTION.md)
- [Indeks rancangan sistem](docs/system-design/00-README.md)
- [Arsitektur sistem](docs/system-design/01-overview-and-architecture.md)
- [Kontrak desain](design-system/DESIGN.md)
- [Provenance design system](docs/DESIGN_SYSTEM_PROVENANCE.md)

## Tim

**Evori Dreamwings**

| Nama | Peran | Program Studi |
| --- | --- | --- |
| Rizky Irswanda Ramadhana | Ketua Tim | Informatika |
| Muhammad Shadiq Al-Fatiy | Anggota | Informatika |
| Raisha Alika Irwandira | Anggota | Sistem Informasi |
| Rendy Rifandi Kurnia | Anggota | Sistem Informasi |

## Kontribusi

Sebelum mengajukan perubahan, baca [`AGENTS.md`](AGENTS.md) dan jalankan `npm run check` dari direktori `web/`. Semua perubahan perhitungan harus merujuk ke model Fuel Ratio tervalidasi, dan seluruh nilai visual harus menggunakan token dari `design-system/styles/tokens.css`.

## Lisensi

Lisensi belum ditentukan untuk repository ini.
