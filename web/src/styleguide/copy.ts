import { type Language, useI18n } from "@/i18n/i18n"

const id = {
  brand: {
    product: "Fuel Ratio Monitoring",
    kind: "Design System",
  },
  tabs: {
    foundation: "Foundation",
    components: "Components Library",
  },
  hero: {
    foundation: {
      kicker: "Foundation",
      title: "Token, tipografi, dan aturan pakai.",
      lead: "Semua nilai di halaman ini dibaca langsung dari CSS yang dipakai aplikasi. Ganti token, halaman ini ikut berubah.",
      cta: "Lihat token warna",
    },
    components: {
      kicker: "Components Library",
      title: "Komponen yang dipakai aplikasi, bukan contoh.",
      lead: "Setiap entri menampilkan primitif aslinya beserta prop yang tersedia. Dikelompokkan menurut kegunaan, bukan menurut nama file.",
      cta: "Mulai dari Action",
    },
  },
  ui: {
    token: "Token",
    value: "Value",
    computed: "Computed",
    preview: "Preview",
    prop: "Prop",
    type: "Type",
    default: "Default",
    copy: "Salin",
    copied: "Tersalin",
    copyLink: "Salin tautan ke bagian ini",
    do: "Lakukan",
    dont: "Hindari",
    import: "Import",
    onThisPage: "Di halaman ini",
  },
  groups: {
    start: "Mulai",
    foundations: "Fondasi",
    action: "Action",
    input: "Data Input",
    status: "Feedback dan Status",
    container: "Container",
    navigation: "Navigation",
    overlay: "Overlay",
    data: "Data Display",
    content: "Content",
  },
  sections: {
    overview: {
      label: "Pengantar",
      title: "Satu kontrak token untuk seluruh aplikasi",
      lead: "Design system ini menyatukan warna, tipografi, jarak, dan bentuk dalam satu berkas token. Aplikasi dan halaman ini membaca berkas yang sama, jadi tidak ada versi kedua yang bisa melenceng.",
      entries: {
        tokens:
          "Tempat seluruh nilai ditulis. Satu-satunya berkas yang perlu diubah untuk menggeser tampilan.",
        bridge: "Mengikat token ke utility Tailwind. Tidak memuat nilai.",
        primitives: "Primitif shadcn yang membaca token lewat kelas Tailwind.",
      },
    },
    setup: {
      label: "Setup",
      title: "Memasang token ke aplikasi",
      lead: "Tiga berkas yang menentukan tampilan: token, jembatan Tailwind, dan konfigurasi Vite. Urutannya penting.",
      entries: {
        order: "Impor token paling akhir agar nilainya menimpa preset shadcn, bukan sebaliknya.",
        bridge:
          "Blok `@theme inline` hanya mengikat token ke utility Tailwind. Jangan menaruh nilai di sini.",
        exceptions:
          "Dua nilai tidak bisa diimpor dan harus hidup di blok `@theme` sendiri agar Tailwind membangkitkan kelasnya.",
        vite: "Token berada di luar root Vite, jadi akses berkasnya perlu diizinkan eksplisit.",
      },
    },
    architecture: {
      label: "Arsitektur token",
      title: "Tiga lapis, satu arah",
      lead: "Nilai mentah hanya ditulis di lapis pertama. Lapis berikutnya merujuk, tidak pernah menyalin, sehingga mengganti satu warna merek cukup di satu tempat.",
      entries: {
        primitive:
          "Ramp mentah. Hanya di sinilah nilai warna literal ditulis, dan komponen tidak boleh memakainya langsung.",
        semantic:
          "Alias bermakna. Lapis inilah yang berganti saat mode gelap aktif, sehingga komponen tidak perlu tahu soal tema.",
        component:
          "Token per komponen. Dipakai saat satu komponen butuh menyimpang tanpa menggeser seluruh sistem.",
        shadcn:
          "Nama yang diharapkan shadcn. Dipetakan ke lapis semantik agar primitif bawaan ikut mengikuti merek.",
      },
    },
    colors: {
      label: "Warna",
      title: "Grafit sebagai dasar, merah sebagai sinyal",
      lead: "Primary adalah grafit, bukan merah. Merah Kideco hidup di `signal`, `ring`, dan `destructive`, dipakai untuk data kunci, fokus, dan peringatan. Jangan memakainya sebagai latar penuh halaman.",
      entries: {
        surface: "Permukaan dan teks. Dipakai hampir setiap komponen.",
        brand: "Aksi utama dan aksen merek.",
        state: "Status operasional. Setiap status punya isi, latar lembut, dan warna teks.",
        chart: "Urutan warna seri data. Pakai berurutan, jangan memilih acak.",
        sidebar: "Token khusus sidebar agar navigasi bisa berbeda tanpa menyentuh permukaan lain.",
        red: "Ramp merah mentah. Rujukan untuk lapis semantik.",
        coal: "Ramp netral mentah. Menentukan seluruh permukaan abu.",
      },
    },
    type: {
      label: "Tipografi",
      title: "Plus Jakarta Sans untuk antarmuka, Fragment Mono untuk angka",
      lead: "Skala dimulai dari 11px karena layar operasional padat. Pakai mono untuk angka yang dibandingkan berderet agar lebarnya tetap.",
      entries: {
        family: "Tiga keluarga font. Serif tersedia tapi tidak dipakai di antarmuka.",
        size: "Skala ukuran dalam piksel.",
        weight: "Empat bobot. Jangan memakai bobot di luar daftar ini.",
        rhythm: "Tinggi baris dan jarak huruf.",
        specimen: "Contoh terpakai.",
      },
    },
    spacing: {
      label: "Jarak",
      title: "Satuan dasar 0.28rem",
      lead: "Satu satuan bernilai sekitar 4.5px, lebih rapat dari bawaan Tailwind. Ini yang membuat tabel dan kartu muat lebih banyak baris tanpa terasa sesak.",
      entries: {
        base: "Nilai dasar. Seluruh utility jarak Tailwind dikalikan dari sini.",
        scale: "Kelipatan yang tersedia.",
      },
    },
    shape: {
      label: "Radius dan elevasi",
      title: "Sudut medium, bayangan lembut",
      lead: "Radius dasar 0.5rem menjaga kontrol tetap ramah tanpa mengurangi presisi dashboard. Elevasi dibangun dari border tipis dan ambient shadow berlapis.",
      entries: {
        radius: "Skala radius. Setiap langkah dihitung dari `--radius`.",
        recipe: "Bahan bayangan. Ubah di sini kalau ingin menggeser seluruh elevasi sekaligus.",
        shadow: "Bayangan tersusun.",
      },
    },
    icons: {
      label: "Ikon",
      title: "HugeIcons di balik antarmuka lucide",
      lead: "Ikon diimpor dari `@/lib/icons`, sebuah shim tipis yang menyeragamkan ketebalan garis ke 2. Jangan mengimpor dari `@hugeicons/react` langsung agar ketebalannya tidak berbeda antar halaman.",
      entries: {
        usage: "Menambah ikon baru: impor ikon HugeIcons, bungkus dengan `make`, lalu ekspor.",
        grid: "Ikon yang sudah tersedia.",
      },
    },
    rules: {
      label: "Aturan pakai",
      title: "Yang dilakukan dan yang dihindari",
      lead: "Aturan berikut menjaga sistem tetap konsisten saat banyak orang menyentuhnya sekaligus.",
      entries: {},
    },
    "action-buttons": {
      label: "Tombol",
      title: "Tombol",
      lead: "Satu tombol primary per layar. Sisanya secondary, outline, atau ghost.",
      entries: {
        Button: "Memicu aksi. Prop `render` menggantikan elemen dasarnya, misalnya jadi tautan.",
      },
    },
    "action-quick": {
      label: "Aksi cepat",
      title: "Aksi cepat",
      lead: "Sekumpulan aksi sekunder yang sering dipakai, ditaruh dekat konten yang dipengaruhinya.",
      entries: {
        QuickActions: "Menyusun daftar aksi jadi baris tombol yang seragam.",
      },
    },
    "input-forms": {
      label: "Formulir",
      title: "Formulir",
      lead: "Selalu bungkus input dengan `Field` agar label, deskripsi, dan pesan galat terhubung ke kontrolnya untuk pembaca layar.",
      entries: {
        Field: "Membungkus satu kontrol beserta label, keterangan, dan galatnya.",
        Input: "Masukan teks satu baris.",
        Textarea: "Masukan teks banyak baris.",
        Select: "Memilih satu nilai dari daftar tertutup.",
        Checkbox: "Menyalakan atau mematikan satu pilihan yang berdiri sendiri.",
        Switch: "Menyalakan atau mematikan pengaturan yang berlaku seketika.",
        RadioGroup: "Memilih satu dari beberapa pilihan yang saling meniadakan.",
        InputGroup: "Menempelkan ikon, teks, atau tombol pada satu sisi input.",
      },
    },
    "input-controls": {
      label: "Kontrol",
      title: "Kontrol",
      lead: "Kontrol nilai kontinu dan petunjuk papan ketik.",
      entries: {
        Slider: "Memilih nilai dalam rentang. Pakai saat nilai persisnya tidak kritis.",
        Kbd: "Menampilkan tombol papan ketik di dalam teks.",
      },
    },
    "status-badges": {
      label: "Badge dan status",
      title: "Badge dan status",
      lead: "Badge menandai keadaan, bukan aksi. Kalau bisa diklik, gunakan tombol.",
      entries: {
        Badge: "Label ringkas untuk kategori atau keadaan.",
        MineStatusBadge: "Badge dengan warna yang sudah dipetakan ke status operasional.",
        ConfidenceLabel: "Menyatakan tingkat keyakinan sebuah angka hasil hitungan.",
      },
    },
    "status-feedback": {
      label: "Peringatan dan pemuatan",
      title: "Peringatan dan pemuatan",
      lead: "Beri tahu keadaan sistem tanpa memblokir pengguna, kecuali memang harus.",
      entries: {
        Alert: "Pesan menetap di dalam halaman.",
        Progress: "Kemajuan proses yang panjangnya diketahui.",
        Skeleton: "Bentuk sementara selama data dimuat. Tirukan tata letak akhirnya.",
        EmptyState: "Keadaan kosong berikut satu jalan keluar yang jelas.",
        RouteFallback: "Penanda pemuatan saat halaman dipecah per rute.",
      },
    },
    "status-notifications": {
      label: "Notifikasi",
      title: "Notifikasi",
      lead: "Riwayat kejadian yang tidak menuntut tindakan seketika.",
      entries: {
        NotificationCenter: "Panel notifikasi di topbar berikut penanda jumlah belum dibaca.",
      },
    },
    "container-surfaces": {
      label: "Kartu dan permukaan",
      title: "Kartu dan permukaan",
      lead: "Kartu memakai border tipis, ambient shadow, dan header band untuk memperjelas hierarki tanpa permukaan yang berat.",
      entries: {
        Card: "Wadah dasar. Susun dari header, konten, dan footer.",
        Separator: "Garis pemisah antar kelompok konten.",
        IconTile:
          "Ubin ikon tonal untuk KPI dan empty state. Navigasi dan tombol memakai ikon tanpa ubin.",
      },
    },
    "container-disclosure": {
      label: "Pengungkapan",
      title: "Pengungkapan",
      lead: "Sembunyikan detail sekunder, jangan informasi yang dibutuhkan untuk mengambil keputusan.",
      entries: {
        Accordion: "Membuka satu bagian konten pada satu waktu.",
        Tooltip:
          "Keterangan singkat saat kursor menunjuk. Jangan menaruh informasi penting di sini.",
      },
    },
    "nav-controls": {
      label: "Remah dan halaman",
      title: "Remah dan halaman",
      lead: "Menunjukkan posisi pengguna dan memindahkannya antar kumpulan data.",
      entries: {
        Breadcrumb: "Jejak posisi dalam hierarki halaman.",
        Pagination: "Berpindah antar halaman data.",
        Stepper: "Kemajuan proses berurutan yang tahapnya diketahui.",
      },
    },
    "nav-shell": {
      label: "Kerangka aplikasi",
      title: "Kerangka aplikasi",
      lead: "Sidebar yang bisa diciutkan, topbar tiga zona, lalu area konten. Semua halaman memakai kerangka yang sama.",
      entries: {
        Shell: "Susunan sidebar, topbar, dan konten.",
        TopbarControls: "Jam, pemilih bahasa, dan tombol tema di sisi kanan topbar.",
        FlowLines: "Dekorasi garis untuk latar halaman masuk. Murni hiasan.",
      },
    },
    "nav-command": {
      label: "Command palette",
      title: "Command palette",
      lead: "Jalan pintas ke seluruh halaman dan aksi lewat Ctrl atau Cmd ditambah K.",
      entries: {
        CommandPalette: "Dialog pencarian berikut hasil yang dikelompokkan.",
      },
    },
    "overlay-dialogs": {
      label: "Dialog dan panel",
      title: "Dialog dan panel",
      lead: "Dialog memutus alur kerja, jadi pakai hanya untuk keputusan yang tidak bisa ditunda.",
      entries: {
        Dialog: "Jendela modal terpusat.",
        Sheet: "Panel yang masuk dari tepi layar. Cocok untuk detail panjang.",
        ActionConfirmDialog: "Konfirmasi untuk aksi yang sulit dibatalkan.",
      },
    },
    "overlay-menus": {
      label: "Menu",
      title: "Menu",
      lead: "Kumpulan aksi yang muncul dari pemicunya.",
      entries: {
        DropdownMenu: "Menu aksi. Kelompokkan dengan pemisah kalau isinya lebih dari lima.",
      },
    },
    "data-table": {
      label: "Tabel",
      title: "Tabel",
      lead: "Ratakan angka ke kanan dan pakai font mono agar digit sejajar antar baris.",
      entries: {
        Table: "Tabel dasar.",
        MineTable: "Tabel dengan kolom terdefinisi dan perataan angka yang sudah diatur.",
      },
    },
    "data-tabs": {
      label: "Tab dan avatar",
      title: "Tab dan avatar",
      lead: "Tab membagi konten setara. Kalau isinya berjenjang, pakai navigasi, bukan tab.",
      entries: {
        Tabs: "Membagi konten ke beberapa panel. Varian `line` untuk tab tingkat halaman.",
        Avatar: "Menampilkan identitas orang atau entitas.",
        AvatarGroup: "Menumpuk beberapa avatar dengan sisa hitungan.",
      },
    },
    "data-metrics": {
      label: "Metrik",
      title: "Metrik",
      lead: "Satu angka per kartu. Selipkan pembandingnya, karena angka tanpa acuan tidak bisa ditindaklanjuti.",
      entries: {
        MineMetricCard: "Kartu KPI berisi nilai, satuan, dan perubahan.",
      },
    },
    "data-progress": {
      label: "Kemajuan dan bilah",
      title: "Kemajuan dan bilah",
      lead: "Menunjukkan komposisi dan capaian terhadap target.",
      entries: {
        MineProgressBar: "Capaian terhadap target berikut labelnya.",
        SegmentBar: "Komposisi beberapa bagian dalam satu bilah.",
      },
    },
    "data-charts": {
      label: "Grafik",
      title: "Grafik",
      lead: "Grafik memakai token `chart-1` sampai `chart-5` supaya ikut berganti saat mode gelap aktif.",
      entries: {
        MiniSparkline: "Tren ringkas tanpa sumbu, untuk disisipkan di dalam kartu.",
        ProductionTrendChart: "Tren produksi berikut sumbu dan tooltip.",
      },
    },
    "content-headers": {
      label: "Header dan konten",
      title: "Header dan konten",
      lead: "Setiap halaman dibuka dengan judul, satu kalimat konteks, lalu aksinya.",
      entries: {
        MinePageHeader: "Judul halaman, deskripsi, dan slot aksi.",
        MineCardHeader: "Header di dalam kartu berikut ikon dan aksi.",
        ReadableContent: "Blok teks, daftar fakta, dan ringkasan status untuk konten yang dibaca.",
      },
    },
    "content-filters": {
      label: "Filter",
      title: "Filter",
      lead: "Filter berlaku ke seluruh halaman, jadi tempatnya tetap di bawah header.",
      entries: {
        FilterBar: "Baris filter periode dan entitas.",
      },
    },
  },
  rules: {
    do: [
      "Ambil warna dari token semantik seperti `--color-text-subtle`, bukan dari ramp mentah.",
      "Pakai `signal` untuk menarik perhatian ke satu titik saja per layar.",
      "Pakai font mono untuk angka yang dibandingkan berderet.",
      "Tambahkan token baru di `tokens.css`, lalu ikat ke Tailwind lewat `@theme inline`.",
      "Andalkan garis rambut dan latar muted untuk memisahkan permukaan.",
    ],
    dont: [
      "Jangan menulis nilai warna literal di dalam komponen.",
      "Jangan memakai merah sebagai latar penuh halaman atau kartu.",
      "Jangan menambah bobot font di luar empat yang tersedia.",
      "Jangan menumpuk bayangan tebal untuk membuat kedalaman.",
      "Jangan mengubah nilai di `index.css` kalau token yang sama sudah ada di `tokens.css`.",
    ],
  },
  footer: "Token bersumber dari design-system/styles/tokens.css",
}

export type StyleguideCopy = typeof id
export type SectionId = keyof StyleguideCopy["sections"]
export type GroupId = keyof StyleguideCopy["groups"]

const en: StyleguideCopy = {
  brand: {
    product: "Fuel Ratio Monitoring",
    kind: "Design System",
  },
  tabs: {
    foundation: "Foundation",
    components: "Components Library",
  },
  hero: {
    foundation: {
      kicker: "Foundation",
      title: "Tokens, type, and usage rules.",
      lead: "Every value on this page is read from the same CSS the app uses. Change a token and this page changes with it.",
      cta: "See color tokens",
    },
    components: {
      kicker: "Components Library",
      title: "The components the app ships, not mockups.",
      lead: "Each entry renders the real primitive and lists the props it accepts. Grouped by purpose, not by file name.",
      cta: "Start with Action",
    },
  },
  ui: {
    token: "Token",
    value: "Value",
    computed: "Computed",
    preview: "Preview",
    prop: "Prop",
    type: "Type",
    default: "Default",
    copy: "Copy",
    copied: "Copied",
    copyLink: "Copy link to this section",
    do: "Do",
    dont: "Avoid",
    import: "Import",
    onThisPage: "On this page",
  },
  groups: {
    start: "Start",
    foundations: "Foundations",
    action: "Action",
    input: "Data Input",
    status: "Feedback and Status",
    container: "Container",
    navigation: "Navigation",
    overlay: "Overlay",
    data: "Data Display",
    content: "Content",
  },
  sections: {
    overview: {
      label: "Introduction",
      title: "One token contract for the whole app",
      lead: "This design system keeps color, type, spacing, and shape in a single token file. The app and this page read that same file, so there is no second version to drift.",
      entries: {
        tokens:
          "Where every value is written. The only file you need to touch to shift how things look.",
        bridge: "Binds tokens to Tailwind utilities. Holds no values.",
        primitives: "The shadcn primitives that consume tokens through Tailwind classes.",
      },
    },
    setup: {
      label: "Setup",
      title: "Wiring tokens into the app",
      lead: "Three files decide how everything looks: the tokens, the Tailwind bridge, and the Vite config. Order matters.",
      entries: {
        order:
          "Import the tokens last so their values win over the shadcn preset, not the other way round.",
        bridge:
          "The `@theme inline` block only binds tokens to Tailwind utilities. Never put values here.",
        exceptions:
          "Two values cannot be imported and must live in their own `@theme` block for Tailwind to generate their classes.",
        vite: "The tokens sit outside the Vite root, so file access has to be allowed explicitly.",
      },
    },
    architecture: {
      label: "Token architecture",
      title: "Three layers, one direction",
      lead: "Raw values are written only in the first layer. Later layers reference and never copy, so changing a brand color is a one-line edit.",
      entries: {
        primitive:
          "Raw ramps. This is the only place literal color values are written, and components must not use them directly.",
        semantic:
          "Meaningful aliases. This layer swaps in dark mode, which is why components never have to know about themes.",
        component:
          "Per-component tokens. Use these when one component has to deviate without moving the whole system.",
        shadcn:
          "The names shadcn expects. Mapped onto the semantic layer so the stock primitives follow the brand.",
      },
    },
    colors: {
      label: "Colors",
      title: "Graphite as the base, red as the signal",
      lead: "Primary is graphite, not red. Kideco red lives in `signal`, `ring`, and `destructive`, reserved for key figures, focus, and alerts. Never use it as a full-page wash.",
      entries: {
        surface: "Surfaces and text. Used by nearly every component.",
        brand: "Primary actions and brand accent.",
        state: "Operational states. Each one carries a fill, a soft background, and a text color.",
        chart: "Data series order. Use them in sequence, do not pick at random.",
        sidebar: "Sidebar-only tokens so navigation can differ without touching other surfaces.",
        red: "Raw red ramp. The source the semantic layer points at.",
        coal: "Raw neutral ramp. It decides every grey surface.",
      },
    },
    type: {
      label: "Typography",
      title: "Plus Jakarta Sans for the interface, Fragment Mono for figures",
      lead: "The scale starts at 11px because operational screens are dense. Use mono for numbers compared down a column so digit widths line up.",
      entries: {
        family: "Three families. Serif exists but is not used in the interface.",
        size: "Size scale in pixels.",
        weight: "Four weights. Do not introduce any outside this list.",
        rhythm: "Line heights and letter spacing.",
        specimen: "In context.",
      },
    },
    spacing: {
      label: "Spacing",
      title: "A 0.28rem base unit",
      lead: "One unit is about 4.5px, tighter than the Tailwind default. That is what lets tables and cards carry more rows without feeling cramped.",
      entries: {
        base: "The base value. Every Tailwind spacing utility multiplies from here.",
        scale: "The available steps.",
      },
    },
    shape: {
      label: "Radius and elevation",
      title: "Medium corners, soft shadows",
      lead: "The 0.5rem base radius keeps controls approachable without reducing dashboard precision. Elevation combines a thin border with layered ambient shadows.",
      entries: {
        radius: "The radius scale. Every step is derived from `--radius`.",
        recipe: "Shadow ingredients. Change these to shift every elevation at once.",
        shadow: "The composed shadows.",
      },
    },
    icons: {
      label: "Icons",
      title: "HugeIcons behind a lucide-shaped API",
      lead: "Icons come from `@/lib/icons`, a thin shim that pins stroke width to 2. Do not import from `@hugeicons/react` directly or weights will differ between pages.",
      entries: {
        usage: "To add one: import the HugeIcons icon, wrap it with `make`, then export it.",
        grid: "Icons already available.",
      },
    },
    rules: {
      label: "Usage rules",
      title: "Do and avoid",
      lead: "These rules keep the system coherent while several people are editing it at once.",
      entries: {},
    },
    "action-buttons": {
      label: "Buttons",
      title: "Buttons",
      lead: "One primary button per screen. Everything else is secondary, outline, or ghost.",
      entries: {
        Button:
          "Triggers an action. The `render` prop swaps the underlying element, for example to a link.",
      },
    },
    "action-quick": {
      label: "Quick actions",
      title: "Quick actions",
      lead: "A set of frequently used secondary actions, placed next to the content they affect.",
      entries: {
        QuickActions: "Lays a list of actions out as a consistent button row.",
      },
    },
    "input-forms": {
      label: "Forms",
      title: "Forms",
      lead: "Always wrap a control in `Field` so its label, description, and error are tied to it for screen readers.",
      entries: {
        Field: "Wraps one control together with its label, hint, and error.",
        Input: "Single-line text entry.",
        Textarea: "Multi-line text entry.",
        Select: "Picks one value from a closed list.",
        Checkbox: "Turns a single standalone option on or off.",
        Switch: "Turns a setting on or off with immediate effect.",
        RadioGroup: "Picks one of several mutually exclusive options.",
        InputGroup: "Attaches an icon, text, or button to one side of an input.",
      },
    },
    "input-controls": {
      label: "Controls",
      title: "Controls",
      lead: "Continuous value controls and keyboard hints.",
      entries: {
        Slider: "Picks a value in a range. Use it when the exact number is not critical.",
        Kbd: "Renders a keyboard key inside text.",
      },
    },
    "status-badges": {
      label: "Badges and status",
      title: "Badges and status",
      lead: "Badges report a state, not an action. If it is clickable, use a button.",
      entries: {
        Badge: "Compact label for a category or state.",
        MineStatusBadge: "A badge whose color is already mapped to operational status.",
        ConfidenceLabel: "States how much to trust a calculated figure.",
      },
    },
    "status-feedback": {
      label: "Alerts and loading",
      title: "Alerts and loading",
      lead: "Report system state without blocking the user, unless blocking is the point.",
      entries: {
        Alert: "A message that stays in the page.",
        Progress: "Progress through a process of known length.",
        Skeleton: "A placeholder while data loads. Mirror the final layout.",
        EmptyState: "An empty result with one clear way forward.",
        RouteFallback: "The loading marker used while a lazy route resolves.",
      },
    },
    "status-notifications": {
      label: "Notifications",
      title: "Notifications",
      lead: "A history of events that do not demand immediate action.",
      entries: {
        NotificationCenter: "The topbar notification panel with an unread count.",
      },
    },
    "container-surfaces": {
      label: "Cards and surfaces",
      title: "Cards and surfaces",
      lead: "Cards use a thin border, ambient shadow, and header band to clarify hierarchy without heavy surfaces.",
      entries: {
        Card: "The base container. Compose it from header, content, and footer.",
        Separator: "A rule between groups of content.",
        IconTile:
          "A tonal icon tile for KPIs and empty states. Navigation and buttons use bare icons.",
      },
    },
    "container-disclosure": {
      label: "Disclosure",
      title: "Disclosure",
      lead: "Hide secondary detail, never information needed to make the decision on screen.",
      entries: {
        Accordion: "Opens one region of content at a time.",
        Tooltip: "A short hint on hover. Never put essential information here.",
      },
    },
    "nav-controls": {
      label: "Breadcrumb and pagination",
      title: "Breadcrumb and pagination",
      lead: "Shows where the user is and moves them between sets of data.",
      entries: {
        Breadcrumb: "The trail of position through the page hierarchy.",
        Pagination: "Moves between pages of data.",
        Stepper: "Progress through an ordered process with known stages.",
      },
    },
    "nav-shell": {
      label: "App shell",
      title: "App shell",
      lead: "A collapsible sidebar, a three-zone topbar, then the content area. Every page uses the same frame.",
      entries: {
        Shell: "The sidebar, topbar, and content arrangement.",
        TopbarControls: "Clock, language picker, and theme button on the right of the topbar.",
        FlowLines: "Line decoration for the sign-in background. Purely ornamental.",
      },
    },
    "nav-command": {
      label: "Command palette",
      title: "Command palette",
      lead: "A shortcut to every page and action through Ctrl or Cmd plus K.",
      entries: {
        CommandPalette: "A search dialog with grouped results.",
      },
    },
    "overlay-dialogs": {
      label: "Dialog and sheet",
      title: "Dialog and sheet",
      lead: "A dialog interrupts the task, so use one only for decisions that cannot wait.",
      entries: {
        Dialog: "A centered modal window.",
        Sheet: "A panel entering from the screen edge. Good for long detail.",
        ActionConfirmDialog: "Confirmation for an action that is hard to undo.",
      },
    },
    "overlay-menus": {
      label: "Menus",
      title: "Menus",
      lead: "A set of actions that appears from its trigger.",
      entries: {
        DropdownMenu: "An action menu. Group with separators once it exceeds five items.",
      },
    },
    "data-table": {
      label: "Tables",
      title: "Tables",
      lead: "Right-align numbers and set them in mono so digits line up between rows.",
      entries: {
        Table: "The base table.",
        MineTable: "A table with declared columns and numeric alignment already handled.",
      },
    },
    "data-tabs": {
      label: "Tabs and avatars",
      title: "Tabs and avatars",
      lead: "Tabs split content of equal standing. If the content is hierarchical, use navigation instead.",
      entries: {
        Tabs: "Splits content across panels. The `line` variant suits page-level tabs.",
        Avatar: "Represents a person or entity.",
        AvatarGroup: "Stacks several avatars with an overflow count.",
      },
    },
    "data-metrics": {
      label: "Metrics",
      title: "Metrics",
      lead: "One figure per card. Carry its comparison too, because a number without a reference cannot be acted on.",
      entries: {
        MineMetricCard: "A KPI card holding a value, a unit, and a change.",
      },
    },
    "data-progress": {
      label: "Progress and bars",
      title: "Progress and bars",
      lead: "Shows composition and attainment against a target.",
      entries: {
        MineProgressBar: "Attainment against a target, with its label.",
        SegmentBar: "Several parts composed into a single bar.",
      },
    },
    "data-charts": {
      label: "Charts",
      title: "Charts",
      lead: "Charts use the `chart-1` to `chart-5` tokens so they follow the theme into dark mode.",
      entries: {
        MiniSparkline: "A compact axis-free trend to drop inside a card.",
        ProductionTrendChart: "A production trend with axes and a tooltip.",
      },
    },
    "content-headers": {
      label: "Headers and content",
      title: "Headers and content",
      lead: "Every page opens with a title, one line of context, then its actions.",
      entries: {
        MinePageHeader: "Page title, description, and an action slot.",
        MineCardHeader: "An in-card header with an icon and actions.",
        ReadableContent:
          "Prose blocks, fact lists, and status summaries for content that gets read.",
      },
    },
    "content-filters": {
      label: "Filters",
      title: "Filters",
      lead: "Filters apply to the whole page, so they stay directly under the header.",
      entries: {
        FilterBar: "A row of period and entity filters.",
      },
    },
  },
  rules: {
    do: [
      "Take colors from semantic tokens such as `--color-text-subtle`, not from the raw ramps.",
      "Use `signal` to pull attention to exactly one place per screen.",
      "Set numbers compared down a column in mono.",
      "Add new tokens in `tokens.css`, then bind them to Tailwind through `@theme inline`.",
      "Separate surfaces with a hairline and a muted background.",
    ],
    dont: [
      "Do not write literal color values inside a component.",
      "Do not use red as a full-page or full-card wash.",
      "Do not add font weights beyond the four provided.",
      "Do not stack heavy shadows to create depth.",
      "Do not change a value in `index.css` when the same token already exists in `tokens.css`.",
    ],
  },
  footer: "Tokens sourced from design-system/styles/tokens.css",
}

export const COPY: Record<Language, StyleguideCopy> = { id, en }

export function useCopy(): StyleguideCopy {
  const { language } = useI18n()
  return COPY[language]
}

export function useTokenLabels() {
  const { ui } = useCopy()
  return { token: ui.token, value: ui.value, computed: ui.computed, preview: ui.preview }
}

export function useCodeLabels() {
  const { ui } = useCopy()
  return { copy: ui.copy, copied: ui.copied }
}

export function useEntryLabels() {
  const { ui } = useCopy()
  return { prop: ui.prop, type: ui.type, default: ui.default, import: ui.import }
}
