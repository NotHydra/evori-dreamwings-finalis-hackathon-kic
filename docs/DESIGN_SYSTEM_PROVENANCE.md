# Provenance Design System

> Dokumen ini dibuat **sebelum** satu baris kode UI masuk ke repo, dan sengaja di-commit lebih dulu. Tujuannya agar penggunaan ulang design system terdeklarasi di awal riwayat commit, bukan ditemukan belakangan.

| Item | Isi |
|---|---|
| Tim | Evori Dreamwings |
| Kompetisi | Kideco Innovation Challenge (KIC) 2026, kategori Hackathon, babak final onsite |
| Tanggal | 5 Agustus 2026 |
| Sumber design system | Project pribadi anggota tim (Shadiq): `co-miner-prototype` |
| Cakupan yang digunakan ulang | Design system tampilan saja (token, primitif UI, wrapper generik, styleguide) |
| Pemberi izin | **Bu Amel**, dosen Program Studi Informatika ITK, sekaligus perwakilan panitia dosen/eksekutor kegiatan KIC 2026 |
| Cara izin diperoleh | Ditanyakan langsung oleh Shadiq kepada Bu Amel pada hari pelaksanaan |

---

## 1. Dasar aturan

Ketentuan pengerjaan hackathon menyatakan:

> "Dilarang menggunakan kode program yang sudah dibuat sepenuhnya sebelum hari H. **Boilerplate umum dan pengetahuan pribadi diperbolehkan.**"

Design system (token warna, tipografi, radius, spacing, dan primitif UI generik) adalah boilerplate presentasional: ia tidak memuat logika fitur, tidak memuat model domain, dan tidak menyelesaikan bagian mana pun dari studi kasus Fuel Ratio. Atas dasar itu, izin dimintakan dan diberikan.

**Seluruh logika fitur, model data, perhitungan, dan halaman aplikasi ditulis pada hari pelaksanaan.** Batas pemisahnya dijabarkan di bagian 3 dan 4, dan bukan berupa klaim lisan: pemisahan diverifikasi per file lewat pemetaan import.

## 2. Metode verifikasi batas

Sebuah file dinyatakan aman digunakan ulang jika **tidak memiliki ketergantungan sama sekali** ke lapisan domain project lama, yaitu `domain/`, `data/demo-*`, `state/app-store`, dan `types/domain`.

Perintah yang dipakai untuk memisahkan:

```
grep -rln "@/domain\|@/data/demo\|@/state/app-store\|@/types/domain" components/mine/
```

Hasilnya: dari 43 komponen di `components/mine/`, **20 file bersih** dan **23 file terikat domain**. Yang bersih dibawa, yang terikat ditinggalkan seluruhnya. Tidak ada file di zona abu-abu yang dibawa berdasarkan pertimbangan rasa.

## 3. Yang digunakan ulang

| Kelompok | Isi | Alasan |
|---|---|---|
| Token design system | `DESIGN.md`, `styles/tokens.css`, `styles/fonts.css` | Kontrak nilai warna, tipografi, radius, spacing. Murni presentasional. |
| Primitif UI | `components/ui/*` (tanpa sub-folder `map/`) | Komponen shadcn hasil generate, boilerplate publik yang tersedia bagi semua peserta. |
| Utilitas | `lib/utils.ts`, `lib/icons.tsx`, `lib/use-now.ts` | Helper `cn()`, shim ikon, hook jam. Tanpa logika bisnis. |
| Wrapper generik | 20 komponen bersih di `components/mine/`, antara lain `mine-page-header`, `mine-metric-card`, `mine-table`, `mine-status-badge`, `empty-state`, `icon-tile`, `filter-bar`, `topbar-controls` | Pembungkus tipis di atas primitif untuk menegakkan konvensi visual. Menerima seluruh data lewat props. |
| Mesin infrastruktur | pola `i18n`, `use-theme`, `views` | Utilitas kerangka aplikasi, bukan fitur. |
| Styleguide | `DesignSystemPage`, `primitives`, seksi-seksi yang bersih | Halaman peraga design system itu sendiri. |

## 4. Yang sengaja TIDAK digunakan ulang

Seluruh kode fitur project lama ditinggalkan, termasuk yang secara teknis dapat berjalan:

- `features/*` seluruhnya (dashboard, map, trucks, safety, payload, road-weather, iot, recommendations, copilot, reports, admin, auth)
- `domain/*` seluruhnya: `scoring`, `recommendations`, `scenario-simulator`, `copilot`, `alerts`, `dashboard-metrics`, `permissions`, `config-validation`, `storage`
- `data/demo-data.ts`, `data/demo-scenarios.ts`, `data/config.ts`, `data/history.ts`, `data/shift-series.ts`
- `types/domain.ts`, `state/app-store.tsx`, `styleguide/fixtures.ts`
- Isi `i18n/translations.ts` dan `i18n/domain-labels.ts` (mesin i18n boleh, seluruh teksnya ditulis ulang)
- 23 komponen `components/mine/` yang terikat domain: `score-dial`, `sub-score-bar`, `risk-driver-item`, `recommendation-card`, `scenario-card`, `insight-card`, `ai-insight-card`, `active-alerts-card`, `operational-map`, `truck-detail-sheet`, `equipment-utilization`, `shift-progress`, `source-badge`, `use-page-insight`, `score-status`, `labels`, `command-palette`, seluruh `cards/*`, `charts/sub-score-radar`, `charts/utilization-donut`, `playback-bar`

Selain kode, seluruh **konten** project lama juga dibuang: nama produk, tagline, daftar role, dan data notifikasi demo. Tidak ada satu string pun dari domain hauling yang tersisa.

## 5. Yang ditulis baru pada hari pelaksanaan

- Seluruh model data, perhitungan Fuel Ratio, dan halaman fitur
- `state/session-store.tsx` (menggantikan `app-store.tsx` lama)
- `lib/roles.ts` dengan dua role: `admin` dan `user`
- `components/shell/role-island.tsx`, panel melayang untuk berpindah role
- `layout/app-shell.tsx`, ditulis ulang mengikuti pola lama tanpa elemen fitur lama
- Mesin command palette beserta seluruh sumber perintahnya
- Halaman login, seluruh isi terjemahan, dan seluruh halaman route

## 6. Cara memeriksa sendiri

Klaim di dokumen ini dapat diuji langsung terhadap repo:

```
grep -rn "KideCo-Miner\|Superintendent\|DHDT\|dispatcher\|hse" web/src
```

Perintah di atas harus mengembalikan hasil kosong. Riwayat commit juga menunjukkan urutan pengerjaan: dokumen ini lebih dulu, baru kode.
