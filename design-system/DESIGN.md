---
version: alpha
name: Fuel Ratio Monitoring
description: Design system convention for the KIC 2026 Fuel Ratio Monitoring system, derived from the public tweakcn theme and prepared for shadcn-style component workflows.
source:
  tweakcn_theme: "https://tweakcn.com/themes/cmqey7r21000204l709hdgsiy"
  theme_id: "cmqey7r21000204l709hdgsiy"
  reused_from: "co-miner-prototype (see docs/DESIGN_SYSTEM_PROVENANCE.md)"
  visual_reference: "Zellify dashboard screenshots supplied by the team, structure only"
colors:
  # tweakcn / shadcn semantic tokens - light
  background: "hsl(0, 0%, 100%)"
  foreground: "hsl(210, 10%, 15%)"
  card: "hsl(0, 0%, 100%)"
  card-foreground: "hsl(210, 10%, 15%)"
  popover: "hsl(0, 0%, 100%)"
  popover-foreground: "hsl(210, 10%, 15%)"
  primary: "hsl(210, 10%, 18%)"
  primary-foreground: "hsl(0, 0%, 100%)"
  signal: "#eb1529"
  signal-foreground: "hsl(0, 0%, 100%)"
  secondary: "hsl(210, 10%, 96%)"
  secondary-foreground: "hsl(210, 10%, 20%)"
  muted: "hsl(210, 10%, 97%)"
  muted-foreground: "hsl(210, 10%, 40%)"
  accent: "hsl(210, 10%, 94%)"
  accent-foreground: "hsl(210, 10%, 22%)"
  destructive: "hsl(0, 84%, 60%)"
  border: "hsl(210, 10%, 90%)"
  input: "hsl(210, 10%, 90%)"
  ring: "hsl(356, 84%, 48%)"
  # tweakcn / shadcn semantic tokens - dark
  dark-background: "hsl(210, 10%, 4%)"
  dark-foreground: "hsl(0, 0%, 98%)"
  dark-card: "hsl(210, 10%, 7%)"
  dark-primary: "hsl(0, 0%, 92%)"
  dark-signal: "hsl(356, 84%, 58%)"
  dark-secondary: "hsl(210, 10%, 15%)"
  dark-muted: "hsl(210, 10%, 12%)"
  dark-border: "hsl(210, 10%, 16%)"
  chart-1: "hsl(356, 84%, 48%)"
  chart-2: "hsl(210, 10%, 20%)"
  chart-3: "hsl(142, 70%, 45%)"
  chart-4: "hsl(47, 95%, 55%)"
  chart-5: "hsl(25, 95%, 55%)"
typography:
  sans:
    fontFamily: Plus Jakarta Sans
    fallback: ui-sans-serif, sans-serif, system-ui
  serif:
    fontFamily: Georgia
    fallback: serif
  mono:
    fontFamily: Fragment Mono
    fallback: ui-monospace, monospace
  body-md:
    fontSize: 14px
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: -0.0125em
  label:
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.25
rounded:
  base: 0.25rem
  sm: 0.125rem
  md: 0.25rem
  lg: 0.375rem
  xl: 0.5rem
  full: 9999px
spacing:
  base: 0.28rem
components:
  button:
    height: 32px
    rounded: "{rounded.lg}"
    typography: "{typography.label}"
  input:
    height: 32px
    rounded: "{rounded.lg}"
  card:
    rounded: "{rounded.xl}"
---

## Overview

Sistem Monitoring Fuel Ratio memakai design system yang diturunkan dari theme
tweakcn. Sistem ini disiapkan agar workflow desain dan slicing tetap rapi: ada
kontrak `DESIGN.md`, token CSS sebagai source of truth, dan komponen dasar yang
bisa dipakai untuk membuat halaman statis maupun dipetakan ke shadcn/Tailwind.

> Design system ini digunakan ulang dari project pribadi anggota tim atas izin
> panitia. Batas persis apa yang dibawa dan apa yang tidak dicatat di
> `docs/DESIGN_SYSTEM_PROVENANCE.md`.

Kepribadian visual: **industrial, precise, operational, calm, executive**.
Permukaan dan struktur memakai **graphite/coal** netral (`primary` token tetap
graphite untuk active state, sidebar, dan panel brand), selaras dengan palet
korporat Kideco. Merah Kideco (`signal` #eb1529) dipakai **terarah, bukan
ditebar**: sebagai **CTA utama** (tombol primary), highlight data penting, ring
fokus (`ring`), dan alert (`destructive`). Jangan washing seluruh halaman merah;
permukaan, tabel, dan peta tetap netral putih/coal agar mudah dibaca, sementara
aksi yang ingin ditonjolkan memakai merah agar jalur keputusan terlihat jelas.

## Source Of Truth

Urutan prioritas design system:

1. Theme tweakcn untuk token shadcn utama.
2. `styles/tokens.css` untuk nilai CSS variable (single source of truth).
3. `DESIGN.md` untuk aturan intent, penggunaan, dan larangan.

Komponennya hidup sebagai React di app (`web/src/components/ui` + `mine`),
dipamerkan di styleguide React (`web/src/styleguide`, buka `?ds`). Jika nilai
theme tweakcn berubah, update `DESIGN.md` dan `tokens.css` bersama.

## Token Layers: Single Source of Truth

Nilai token (warna, radius, font) hidup **hanya di satu file**:
`styles/tokens.css`. Konsumennya adalah app React:

**App** (`web/src/index.css`): **`@import "../../design-system/styles/tokens.css"`**
(di-import paling akhir agar menimpa scaffold shadcn-nova), lalu `@theme inline`
hanya **mengikat** var itu ke utility Tailwind (`--color-primary: var(--primary)`,
`--color-success: var(--success)`, dst). Tidak ada blok `:root`/`.dark` berisi
nilai di app: hanya binding `var()`. Styleguide React (`?ds`) memakai app yang
sama, jadi **mengubah `tokens.css` → prototype dan styleguide ikut berubah**.

Konvensi penamaan raw state token: `--success`/`--warning`/`--info` (+ `-subtle`
/`-foreground`) dan `--destructive`/`--destructive-subtle`/`--destructive-text`,
dipetakan ke utility Tailwind (`bg-success`, `text-destructive-text`,
`bg-info-subtle`). Alias `--color-state-*` dan ramps `--color-red-*`/`--color-coal-*`
masih ada di `tokens.css` (legacy dari standalone CSS yang sudah dihapus) dan
ikut ter-import: inert/harmless, app memakai utility Tailwind.

Pengecualian (yang **tidak** bisa di-import, harus dijaga manual):
- **`--spacing`** (`0.28rem`) wajib hidup di blok `@theme` app agar Tailwind
  meng-generate skala spacing: satu-satunya nilai yang masih dobel. Samakan
  dengan `tokens.css`.
- **`--text-2xs`** (utility micro-label 11px) khusus app, didefinisikan di
  `@theme` app.

Aturan turunan:
- Ubah warna/radius/font cukup di **`tokens.css`** saja; jangan menambah blok
  nilai di `index.css`.
- Saat mengubah `--spacing`, ubah di **kedua** file.
- Ramps (`--color-red-*`/`--color-coal-*`), skala tipografi, `--shadow-*`, dan
  `--component-*` ikut ter-import ke app (bonus), walau app umumnya memakai
  utility Tailwind.

## Tipografi: skala kecil

Ukuran terkecil yang diperbolehkan adalah **11px** (lihat §Typography). Di app,
gunakan utility **`text-2xs`** (= `0.6875rem`/11px, didefinisikan di
`web/src/index.css`) untuk micro-label, **bukan** arbitrary value seperti
`text-[10px]`/`text-[11px]`.

## Colors

Token inti mengikuti konvensi shadcn:

- `background`, `foreground`, `card`, `popover` untuk permukaan.
- `primary` (graphite) untuk active state, sidebar, panel brand, dan logo mark.
- `signal` (merah Kideco) untuk **CTA utama** (tombol primary `bg-signal`),
  highlight data penting, dan aksen brand yang ingin ditonjolkan.
- `secondary`, `muted`, `accent` untuk permukaan pendukung (semua netral coal).
- `destructive` untuk error, delete, critical incident, dan failure state.
- `border`, `input`, `ring` untuk struktur dan affordance interaktif (`ring`
  tetap merah sebagai sinyal fokus).
- `chart-1` sampai `chart-5` untuk grafik.
- `sidebar-*` untuk navigasi aplikasi.

Merah dipakai **terarah**: CTA primary, sinyal data, fokus, dan alert. Yang
dilarang adalah _washing_: mewarnai permukaan, baris tabel, atau blok besar
dengan merah. Permukaan tetap netral; merah menandai aksi dan sinyal penting,
sehingga jalur keputusan menonjol tanpa membuat halaman terasa seperti campaign
page.

## Typography

Font utama adalah **Plus Jakarta Sans** (Google Fonts, OFL) untuk UI, heading,
tabel, dan form.
Font monospace adalah **Fragment Mono** (Google Fonts, OFL) untuk kode, ID alat,
timestamp, nilai sensor, dan data teknis. Georgia tersedia sebagai serif
fallback, bukan aksen utama.

> Catatan: Fragment Mono hanya punya 1 bobot (400) + italic, cukup untuk ID,
> timestamp, dan nilai sensor.

Konvensi:

- Heading memakai Plus Jakarta Sans dengan weight 600 atau 700.
- Body default 14px, line-height 1.5, letter-spacing `-0.0125em`.
- Label dan caption boleh lebih padat, tetapi jangan di bawah 11px.
- Angka operasional dapat memakai `font-variant-numeric: tabular-nums`.

Hierarki heading harus **terbaca jelas stepnya** (jangan datar). Tangga acuan:

- **Page title** (`MinePageHeader`): 24px (`text-2xl`), 30px di `sm`, elemen
  paling dominan di tiap halaman feature.
- **Section / card title**: 16-20px (`text-base`/`text-lg`/`text-xl`).
- **Body**: 14px. **Caption / micro-label**: 11-12px (`text-2xs`/`text-xs`).

Density body dan tabel tetap dijaga padat; yang diperbesar hanya puncak tangga
(judul) agar scaling antar level terlihat. Skala fluid (`vw`/`clamp()`) **tidak**
dipakai: kurang cocok untuk dashboard data-padat.

## Layout

Spacing berbasis `0.28rem` (~4.5px, dinaikkan dari 0.25rem agar lebih lega).
Untuk dashboard dan halaman operasional,
prioritaskan density yang balanced: cukup padat untuk scanning, tetapi masih
punya ruang antar grup informasi.

Pola layout awal:

- App shell: sidebar 280px + topbar 64px.
- Content: max width nyaman untuk tabel dan kartu KPI.
- Cards: radius 0.5rem (`--radius-xl`), border tipis, ambient shadow rendah.
- Tables: header muted, row hover lembut, numeric right aligned.
- Forms: label di atas field, help/error text kecil di bawah.

## Elevation

Elevation memakai border tipis dan ambient shadow berlapis:

- `shadow-xs` untuk field, tombol outline, dan active navigation.
- `shadow-sm` untuk card dan table container.
- `shadow-md` untuk dropdown, popover, dan floating control.
- `shadow-lg` untuk modal dan drawer.

Shadow harus lembut dan menyebar. Hindari satu bayangan hitam pekat. Permukaan
yang menetap tetap memakai border sebagai pembentuk utama, sedangkan overlay
boleh memakai shadow yang lebih tegas.

Pada dark mode, kedalaman tidak bergantung pada shadow. Susun permukaan dari
`background` yang paling gelap, lalu `card`, `sidebar-accent`, dan `input` untuk
kontrol interaktif. Border tipis menjaga batas antarlapisan. Token `signal`
tetap sama agar identitas Kideco konsisten di kedua tema.

## Shapes

Radius dasar memakai `0.25rem`. Tangga radius sengaja tipis dan datar agar sudut
tetap presisi untuk dashboard operasional, dengan step `+0.125rem` supaya `sm`
tidak pernah jatuh ke 0 dan `xl` tetap tajam.
Referensi Zellify hanya memengaruhi grammar corner dan elevation. Warna, font,
aset, serta identitas merek mereka tidak digunakan.

- `sm` untuk badge kecil dan kontrol internal.
- `md` untuk item menu dan action kecil.
- `lg` untuk button, input, select, dan tabs.
- `xl` untuk card utama dan panel.
- `full` untuk pill, avatar, dan status dot.

## Components

Komponen awal yang harus stabil:

- Button: primary, secondary, outline, ghost, destructive.
- Card: default, hoverable, KPI card.
- Badge: primary, success, warning, danger, neutral.
- Input, select, textarea, field.
- App shell: sidebar, topbar, page header.
- Table, toolbar, pagination.
- Alert, empty state, modal, drawer, toast.

Untuk workflow aplikasi nanti, shadcn primitive menjadi layer dasar, sedangkan
konvensi Fuel Ratio Monitoring masuk ke wrapper domain seperti `MineButton`,
`MineStatusBadge`, `MineDataTable`, `MinePageHeader`, dan `MineMetricCard`.

## Shadcn Mapping

Token shadcn yang wajib ada:

- `--background`
- `--foreground`
- `--card`
- `--card-foreground`
- `--popover`
- `--popover-foreground`
- `--primary`
- `--primary-foreground`
- `--secondary`
- `--secondary-foreground`
- `--muted`
- `--muted-foreground`
- `--accent`
- `--accent-foreground`
- `--destructive`
- `--destructive-foreground`
- `--border`
- `--input`
- `--ring`
- `--radius`
- `--sidebar-*`

Alias semantik Fuel Ratio Monitoring boleh ditambahkan di atas token ini, tetapi jangan
menghapus token shadcn karena nanti akan dipakai Tailwind/shadcn.

## Do's And Don'ts

- Do: pakai token CSS, bukan raw color di komponen.
- Do: pakai `signal` merah untuk CTA primary dan sinyal penting; `primary`
  graphite untuk active state, sidebar, dan panel brand.
- Do: jaga merah tetap terarah pada aksi/sinyal, jangan mewarnai permukaan atau
  baris tabel dengan merah (no washing).
- Do: pisahkan state success, warning, danger, dan info dari warna brand.
- Do: pakai table dan KPI card yang mudah discan.
- Do: pastikan dark mode tetap kontras.
- Don't: mengubah nilai tweakcn di satu file saja.
- Don't: membuat UI terlalu marketing atau terlalu dekoratif.
- Don't: memakai warna merah untuk semua state.
- Don't: memakai card di dalam card tanpa kebutuhan jelas.
- Don't: membuat chart hanya bergantung pada warna tanpa label.
