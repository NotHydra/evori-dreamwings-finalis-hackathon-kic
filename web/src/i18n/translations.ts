/**
 * UI copy for the application shell.
 *
 * `id` is the canonical set: it defines the key shape, and English must match it
 * exactly (TypeScript enforces this below). Only shell-level copy lives here.
 * Feature copy is added alongside each feature as it is built.
 *
 * Placeholders use `{name}` and are filled by `interpolate()` in i18n.tsx.
 */

const id = {
  // Product identity
  "app.name": "Fuel Ratio Monitoring",
  "app.tagline": "Monitoring Berbasis Aktivitas",
  "app.owner": "Kideco Innovation Challenge 2026",

  // Navigation groups
  "nav.overview": "Ikhtisar",
  "nav.monitoring": "Monitoring",
  "nav.analisis": "Analisis",
  "nav.sistem": "Sistem",

  // Navigation items
  "nav.dashboard": "Dashboard",
  "nav.kontraktor": "Fuel Ratio Kontraktor",
  "nav.aktivitas": "Konsumsi per Aktivitas",
  "nav.spo": "Penyelarasan SPO",
  "nav.referensi": "Data Referensi",
  "nav.pengaturan": "Pengaturan",
  "nav.styleguide": "Design System",
  "nav.signOut": "Keluar",

  // Account menu
  "account.profile": "Profil",
  "account.help": "Bantuan",
  "account.language": "Bahasa",
  "account.theme": "Tema",
  "account.themeLight": "Terang",
  "account.themeDark": "Gelap",
  "account.themeSystem": "Sistem",
  "account.loginTime": "Waktu masuk",
  "account.signOutTitle": "Keluar dari sistem?",
  "account.signOutBody": "Sesi akan diakhiri dan Anda kembali ke halaman masuk.",
  "account.cancel": "Batal",

  // Roles
  "role.title": "Peran",
  "role.admin": "Admin",
  "role.user": "User",
  "role.switch": "Ganti peran",
  "role.hint": "Peran menentukan menu dan aksi yang tersedia.",

  // Login
  "login.title": "Masuk",
  "login.subtitle": "Sistem Monitoring Fuel Ratio berbasis aktivitas produksi.",
  "login.email": "Email",
  "login.password": "Kata sandi",
  "login.emailPlaceholder": "nama@kideco.co.id",
  "login.submit": "Masuk ke sistem",
  "login.roleLabel": "Masuk sebagai",
  "login.note": "Halaman ini belum terhubung ke autentikasi. Peran dapat diganti kapan saja dari panel peran di dalam aplikasi.",

  // Command palette
  "cmd.open": "Cari",
  "cmd.placeholder": "Cari halaman atau aksi...",
  "cmd.empty": "Tidak ada hasil.",
  "cmd.pages": "Halaman",
  "cmd.actions": "Aksi",
  "cmd.toggleTheme": "Ganti tema terang atau gelap",
  "cmd.switchLanguage": "Ganti bahasa",
  "cmd.switchRole": "Ganti peran ke {role}",
  "cmd.openStyleguide": "Buka Design System",

  // Notifications
  "notif.title": "Notifikasi",
  "notif.new": "{count} baru",
  "notif.viewAll": "Lihat semua",
  "notif.empty": "Belum ada notifikasi.",

  // Quick actions and confirm dialog
  "actions.title": "Aksi",
  "actions.more": "Aksi lainnya",
  "actions.affectedUnits": "Unit terdampak",
  "actions.readOnlyNote": "Sistem ini bersifat pendukung keputusan. Aksi dicatat, bukan dieksekusi ke unit.",
  "actions.applied": "{label} tercatat.",
  "actions.applyNow": "Terapkan",
  "actions.notNow": "Nanti saja",

  // Filter bar
  "filter.search": "Cari...",
  "filter.period": "Periode",
  "filter.sort": "Urutkan",
  "filter.allTime": "Semua periode",
  "filter.thisShift": "Shift ini",
  "filter.today": "Hari ini",
  "filter.last7d": "7 hari terakhir",

  // Confidence tiers
  "confidence.high": "Keyakinan tinggi",
  "confidence.medium": "Keyakinan sedang",
  "confidence.low": "Keyakinan rendah",

  // Shared labels
  "common.status": "Status",
  "common.score": "Skor",
  "common.confidence": "Keyakinan",
  "common.more": "Lainnya",
  "common.language.indonesian": "Bahasa Indonesia",
  "common.language.english": "English",

  // Placeholder pages
  "page.soon.title": "Belum tersedia",
  "page.soon.body": "Halaman ini masih berupa kerangka. Komponennya akan diisi setelah rancangan fitur ditetapkan.",
  "page.dashboard.desc": "Ringkasan Fuel Ratio berbasis aktivitas produksi.",
  "page.kontraktor.desc": "Perbandingan Fuel Ratio antar kontraktor.",
  "page.aktivitas.desc": "Konsumsi fuel per aktivitas: loading, hauling, supporting, dewatering.",
  "page.spo.desc": "Penyelarasan Fuel Ratio dengan Standar Parameter Operasi dan target produksi.",
  "page.referensi.desc": "Tabel referensi konsumsi fuel dan produktivitas unit.",
  "page.pengaturan.desc": "Konfigurasi sistem dan parameter global.",
} as const

export type TranslationKey = keyof typeof id

const en: Record<TranslationKey, string> = {
  "app.name": "Fuel Ratio Monitoring",
  "app.tagline": "Activity-based Monitoring",
  "app.owner": "Kideco Innovation Challenge 2026",

  "nav.overview": "Overview",
  "nav.monitoring": "Monitoring",
  "nav.analisis": "Analysis",
  "nav.sistem": "System",

  "nav.dashboard": "Dashboard",
  "nav.kontraktor": "Contractor Fuel Ratio",
  "nav.aktivitas": "Consumption by Activity",
  "nav.spo": "SPO Alignment",
  "nav.referensi": "Reference Data",
  "nav.pengaturan": "Settings",
  "nav.styleguide": "Design System",
  "nav.signOut": "Sign out",

  "account.profile": "Profile",
  "account.help": "Help",
  "account.language": "Language",
  "account.theme": "Theme",
  "account.themeLight": "Light",
  "account.themeDark": "Dark",
  "account.themeSystem": "System",
  "account.loginTime": "Signed in at",
  "account.signOutTitle": "Sign out?",
  "account.signOutBody": "Your session will end and you will return to the sign-in page.",
  "account.cancel": "Cancel",

  "role.title": "Role",
  "role.admin": "Admin",
  "role.user": "User",
  "role.switch": "Switch role",
  "role.hint": "The role decides which menus and actions are available.",

  "login.title": "Sign in",
  "login.subtitle": "Activity-based Fuel Ratio monitoring system.",
  "login.email": "Email",
  "login.password": "Password",
  "login.emailPlaceholder": "name@kideco.co.id",
  "login.submit": "Sign in",
  "login.roleLabel": "Sign in as",
  "login.note": "This page is not wired to authentication yet. The role can be changed at any time from the role panel inside the app.",

  "cmd.open": "Search",
  "cmd.placeholder": "Search pages or actions...",
  "cmd.empty": "No results.",
  "cmd.pages": "Pages",
  "cmd.actions": "Actions",
  "cmd.toggleTheme": "Toggle light or dark theme",
  "cmd.switchLanguage": "Switch language",
  "cmd.switchRole": "Switch role to {role}",
  "cmd.openStyleguide": "Open Design System",

  "notif.title": "Notifications",
  "notif.new": "{count} new",
  "notif.viewAll": "View all",
  "notif.empty": "No notifications yet.",

  "actions.title": "Actions",
  "actions.more": "More actions",
  "actions.affectedUnits": "Affected units",
  "actions.readOnlyNote": "This system supports decisions. Actions are recorded, not executed on the units.",
  "actions.applied": "{label} recorded.",
  "actions.applyNow": "Apply",
  "actions.notNow": "Not now",

  "filter.search": "Search...",
  "filter.period": "Period",
  "filter.sort": "Sort",
  "filter.allTime": "All time",
  "filter.thisShift": "This shift",
  "filter.today": "Today",
  "filter.last7d": "Last 7 days",

  "confidence.high": "High confidence",
  "confidence.medium": "Medium confidence",
  "confidence.low": "Low confidence",

  "common.status": "Status",
  "common.score": "Score",
  "common.confidence": "Confidence",
  "common.more": "More",
  "common.language.indonesian": "Bahasa Indonesia",
  "common.language.english": "English",

  "page.soon.title": "Not available yet",
  "page.soon.body": "This page is still a shell. Its components will be filled in once the feature design is settled.",
  "page.dashboard.desc": "Activity-based Fuel Ratio summary.",
  "page.kontraktor.desc": "Fuel Ratio comparison across contractors.",
  "page.aktivitas.desc": "Fuel consumption per activity: loading, hauling, supporting, dewatering.",
  "page.spo.desc": "Fuel Ratio alignment with Standard Operating Parameters and production targets.",
  "page.referensi.desc": "Reference tables for unit fuel consumption and productivity.",
  "page.pengaturan.desc": "System configuration and global parameters.",
}

export const translations = { id, en } as const
