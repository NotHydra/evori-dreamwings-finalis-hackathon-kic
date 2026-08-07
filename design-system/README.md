# Fuel Ratio Monitoring Design System

Design system convention untuk Sistem Monitoring Fuel Ratio. Struktur ini mengikuti pola
kerja WPM: dokumentasi desain lebih dulu, lalu token dan komponen CSS sebagai
source of truth untuk halaman statis maupun mapping ke shadcn/Tailwind.

## Files

| File | Purpose |
|------|---------|
| `DESIGN.md` | Kontrak desain, token utama, aturan penggunaan, dan mapping shadcn. |
| `styles/tokens.css` | **Single source of truth** token tweakcn/shadcn + alias semantik Fuel Ratio Monitoring. Di-`@import` oleh app. |
| `styles/fonts.css` | Referensi loader font (Plus Jakarta Sans + Fragment Mono). |

## How To View

Styleguide adalah halaman **React** di app, bukan lagi HTML statis:

```text
cd web && npm run dev   →   buka http://localhost:5173/?ds
```

Sumbernya di `web/src/styleguide/DesignSystemPage.tsx`. Ubah `styles/tokens.css`
→ prototype dan styleguide ikut berubah.

## Source Theme

Theme awal diambil dari tweakcn:

```text
https://tweakcn.com/themes/cmqey7r21000204l709hdgsiy
```

Jika theme di tweakcn berubah, update `DESIGN.md` dan `styles/tokens.css`
bersama agar kontrak dan implementasi tetap sinkron.
