# Ringkasan & Implikasi Desain — Diskusi Domain Expert #2

> **Sumber otoritatif**: [`04-transcript-short-discussion-with-domain-expert-2-manual.md`](./04-transcript-short-discussion-with-domain-expert-2-manual.md) (transkrip manual oleh tim dari `04-audio-short-discussion-with-domain-expert-2.m4a`, ±10,5 menit).
> Dokumen ini adalah ringkasan temuan + implikasi desainnya. Jika ada perbedaan, transkrip manual yang berlaku.

## Temuan Kunci

### 1. Tabel `Ref_Prodty Hauler per 100mtr` = sheet simulasi internal
Sheet itu dipakai tim Kideco untuk menghitung simulasi speed/jarak dan "abis ngitung lupa dihapus". Untuk case KIC, **hanya baris 3,9 km (highlight hijau) yang menjadi acuan**. Baris-baris lain tidak dipakai — tapi strukturnya tetap berguna sebagai *engine* perhitungan produktivitas pada jarak berapa pun.

### 2. Distance = bagian dari plan bulanan, dikunci per bulan
Contoh dari expert: plan Kideco bulan Agustus — target OB 1 juta BCM, target batu bara 500.000, dengan **distance dikunci 3,9 km**. Bulan berikutnya **bisa berubah — naik atau turun**. Konteks: dua jenis disposal — **in-pit dump** (menimbun kembali pit yang selesai digali; *mengurangi* distance) dan **out-pit dump**; case 3,9 km tergolong jauh (buang keluar). Tambang makin tua umumnya makin jauh.

### 3. Definisi distance: sekali jalan (one-way), front → disposal
3,9 km = pergi saja; pulang 3,9 km lagi. Siklus bolak-balik sudah ditangani rumus cycle time (haul + return). Berlaku untuk tipe unit HD.

### 4. Produktivitas: BCM per jam per unit, dirata-rata per tipe
- Rumus productivity = **BCM/jam/unit**. Satu *fleet* = 1 excavator + 5 DT/HD; produktivitas tiap unit bisa beda (HD-1 100, HD-2 150) → yang dipakai **rata-rata per tipe unit** (mis. HD785 ≈ 100 BCM/jam).
- Pencatatan **akumulatif per shift** (shift = 12 jam): volume total per hari ÷ jumlah **rit** (ritase/trip) → produktivitas (contoh: 1.000 BCM ÷ 10 rit).
- Yang diinput ke sistem: **nilai produktivitas (rata-rata)** — "kita ngelihatnya by productivity-nya tok".
- **HM (Hour Meter)** = odometer jam operasi alat berat; unit punya sensor.

### 5. Alur data: kontraktor mengisi, Kideco mengolah
- Data yang diterima Kideco = **file Excel dari kontraktor** ("ada manual sama sistem, pokoknya dua").
- Kontraktor besar sudah otomatis via **FMS (Fleet Management System)** real-time: GPS + sensor; review per jam bisa menunjukkan kenapa produktivitas tidak tercapai (unit ke mana, idle, istirahat).
- FMS kontraktor **collect di akhir shift**, baru dikirim ke Kideco — **data jadi + alasan kenapa tidak achieve** (a, b, c, d).
- Statement tim (pasca diskusi): operator Kideco mengimpor Excel tersebut di **akhir setiap shift → 2×/hari**.

### 6. Pengguna sistem = karyawan Kideco (sisi owner)
Kontraktor **bukan pengguna sistem** — hanya menyetor data; **data diinput oleh operator Kideco**; tujuan sistem: mempermudah analisa. (Keputusan tim: ikut model ini — role Admin + Operator/Analis, kontraktor sebagai entitas data.)

### 7. Anti-kecurangan: dikunci plan bulanan + aktual, bukan handbook
- Ada **manual book per alat** sebagai referensi, tapi tidak dikunci ke situ: performa unit menurun seiring umur → **fuel ratio naturally naik seiring umur unit**.
- Kuncinya: **aktual yang dilaporkan kontraktor** yang tersilang dengan **plan bulanan** — plan dibuat Kideco (owner) dengan mempertimbangkan populasi & kondisi unit kontraktor, sehingga manipulasi terlihat.
- **Validasi kebenaran data = divisi lain (auditor/validator)**. Scope tim: **analisa penggunaan — "sesuai nggak nih"**.

### 8. Scope penugasan (penutup)
"Ranah kalian: analis, buat sistemnya aja" — **otomatisasi & digitalisasi loading, hauling, dan dewatering** (expert menegaskan: "Betul. Dewatering juga."). Data yang diberikan adalah versi basic yang disederhanakan.

## Implikasi terhadap desain (dicatat tim)

| # | Temuan | Dampak ke desain |
|---|---|---|
| 1 | Hanya baris 3,9 km yang jadi acuan; distance dikunci per bulan (bisa naik/turun) | **Distance = parameter input bulanan** dalam plan; kurva cycle-time dipakai sebagai engine baseline & simulator what-if |
| 2 | Plan bulanan berisi target OB + batu bara + distance | Entitas **Plan Bulanan** di data model (per kontraktor): target OB, target coal, distance — sekaligus jadi kunci pembanding anti-kecurangan |
| 3 | Data per jam akumulatif per shift + alasan shortfall; dikirim akhir shift | Ingest **batch per shift (2×/hari)** berisi baris per jam + field **rit** + field **alasan/keterangan** |
| 4 | Rata-rata produktivitas per tipe unit | Konsisten dengan model FR terverifikasi di `02` |
| 5 | Pengguna = karyawan Kideco | Role: **Admin + Operator/Analis** (internal); kontraktor = entitas data, bukan login |
| 6 | Validasi kebenaran = divisi lain | Scope validasi sistem: **sanity/kewajaran & kesesuaian SPO** saja |
| 7 | FR naik seiring umur unit; handbook hanya titik awal | Memperkuat lever insight #3 (FC ↑ = kondisi/umur alat); SPO baseline harus bisa direvisi berkala, tidak statis handbook |
