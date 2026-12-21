/**
 * SIMULATOR PASAR LOAK - DATA STATIS (data.js)
 * ------------------------------------------------------------------
 * Semua data game ada di sini: konfigurasi, barang, atribut, alat,
 * sumber berburu, pembeli, lore, event, dan upgrade.
 * Untuk menambah barang atau cerita baru, cukup edit file ini!
 */
window.Loak = window.Loak || {};

window.Loak.DATA = (() => {
  const CONFIG = {
    SAVE_KEY: "simulator_pasar_loak_v2",
    SAVE_VERSION: 2,
    UANG_AWAL: 500000,
    UTANG_AWAL: 10000000, // Rp10 juta agar terasa menantang tapi cepat tercapai saat prototipe
    ENERGI_AWAL: 8,
    KAPASITAS_STOK_AWAL: 8,
    KAPASITAS_ETALASE_AWAL: 4,
    INTERVAL_CICILAN: 7, // Batas waktu 7 hari untuk mencicil
    JUMLAH_CICILAN: 500000, // Minimal cicilan per 7 hari agar bebas denda/bunga
    DENDA_UTANG: 500000, // Tambahan utang (+Rp500rb) jika lewat 7 hari belum mencicil
    MAKS_GAGAL_CICILAN: 5, // Bangkrut jika menunggak >7 hari sebanyak 5 kali
    PITY_PER_HARI: 0.15,
    JAM_BUKA_MENIT: 6 * 60,   // 06:00 WIB
    JAM_TUTUP_MENIT: 21 * 60, // 21:00 WIB (pasar & etalase otomatis tutup)
    ADSENSE_CLIENT: "ca-pub-4626501946259699",
    ADSENSE_SLOT_ID: "",      // Opsional: isi 10 digit Ad Unit Slot ID dari dashboard AdSense
    DIRECT_AD_URL: "https://acidic-deal.com/DiSmf5", // Direct Link Iklan / Sponsor
    POPUP_AD_SCRIPT_URL: "https://bauval.org/14/4df68f468c1f32056176984055a76b3a", // Script iklan pop-up (jeda 7 menit)
    AD_INTERVAL_MIN: 7,       // Munculkan jeda iklan & pop-up setiap 7 menit
  };

  const KATEGORI = {
    elektronik: { nama: "Elektronik", nilaiUmum: 90000, ikon: "📻" },
    audio:      { nama: "Audio & Musik", nilaiUmum: 75000, ikon: "🎵" },
    kamera:     { nama: "Kamera", nilaiUmum: 110000, ikon: "📷" },
    rumah:      { nama: "Rumah Tangga", nilaiUmum: 40000, ikon: "🏺" },
    seni:       { nama: "Seni & Koleksi", nilaiUmum: 120000, ikon: "🖼️" },
    aksesoris:  { nama: "Jam & Aksesori", nilaiUmum: 85000, ikon: "⌚" },
  };

  const RARITY = {
    umum:       { nama: "Umum",       bobot: 60, warna: "#6b7280" },
    tidak_umum: { nama: "Tidak Umum", bobot: 25, warna: "#2563eb" },
    langka:     { nama: "Langka",     bobot: 10, warna: "#7c3aed" },
    epik:       { nama: "Epik",       bobot: 4,  warna: "#d97706" },
    legendaris: { nama: "Legendaris", bobot: 1,  warna: "#dc2626" },
  };

  // Atribut tersembunyi yang memengaruhi nilai asli dan bisa memicu lore
  const ATRIBUT = {
    tanda_pabrik:   { nama: "Cap Pabrik Asli",      pengali: 1.25, ket: "Stemped pabrik resmi masih terbaca jelas." },
    segel_pabrik:   { nama: "Segel Utuh",           pengali: 1.35, ket: "Belum pernah dibongkar sejak keluar pabrik." },
    retak_halus:    { nama: "Retak Halus",          pengali: 0.78, ket: "Ada retakan tipis yang mengurangi nilai." },
    tabung_asli:    { nama: "Komponen Orisinal",    pengali: 1.40, ket: "Komponen dalam masih bawaan era aslinya." },
    stiker_rri:     { nama: "Stiker Servis RRI",    pengali: 2.20, ket: "Bekas studio siaran RRI daerah!" },
    perbaikan_lama: { nama: "Bekas Tambalan Lama",  pengali: 0.85, ket: "Pernah diperbaiki secara kasar di masa lalu." },
    tanda_tangan:   { nama: "Tanda Tangan Asli",    pengali: 2.40, ket: "Tanda tangan pembuat/tokoh tersembunyi." },
    jenis_logam:    { nama: "Logam Murni/Kuningan", pengali: 1.45, ket: "Material lebih mahal dari versi biasa." },
    ukiran_dalam:   { nama: "Ukiran Nama",          pengali: 1.80, ket: "Ada ukiran pesan pribadi di bagian dalam." },
    tahun_awal:     { nama: "Cetakan Tahun Awal",   pengali: 1.50, ket: "Produksi gelombang pertama, diburu kolektor." },
    kelangkaan:     { nama: "Edisi Terbatas",       pengali: 1.75, ket: "Hanya diproduksi dalam jumlah sedikit." },
    naskah_terlipat:{ nama: "Naskah Terlipat",      pengali: 1.90, ket: "Terselip kertas ketikan lama di dalamnya." },
    rol_film:       { nama: "Rol Film Terpakai",    pengali: 1.85, ket: "Masih ada rol film lawas yang belum dicuci." },
    surat_lama:     { nama: "Surat & Foto Lama",    pengali: 1.30, ket: "Berisi kenangan keluarga puluhan tahun lalu." },
    patina:         { nama: "Patina Asli",          pengali: 1.60, ket: "Lapisan usia alami. Hati-hati: hilang jika dipoles/repaint!" },
  };

  // Alat inspeksi dan atribut apa saja yang bisa diungkapkannya
  const ALAT = {
    kaca_pembesar: {
      nama: "Kaca Pembesar",
      ikon: "🔍",
      biayaEnergi: 1,
      ket: "Mencari cap pabrik, retak halus, ukiran, dan patina.",
      ungkap: ["tanda_pabrik", "segel_pabrik", "retak_halus", "ukiran_dalam", "patina", "naskah_terlipat", "surat_lama"],
    },
    lampu_uv: {
      nama: "Lampu UV",
      ikon: "🔦",
      biayaEnergi: 1,
      ket: "Cek keaslian (asli/replika), bekas perbaikan, tanda tangan, dan stiker.",
      ungkap: ["keaslian", "perbaikan_lama", "tanda_tangan", "stiker_rri"],
    },
    magnet: {
      nama: "Magnet Uji",
      ikon: "🧲",
      biayaEnergi: 1,
      ket: "Mendeteksi jenis logam, komponen orisinal, dan rol film.",
      ungkap: ["jenis_logam", "tabung_asli", "rol_film"],
    },
    buku_katalog: {
      nama: "Buku Katalog",
      ikon: "📖",
      biayaEnergi: 1,
      ket: "Mencocokkan tahun produksi awal dan edisi terbatas.",
      ungkap: ["tahun_awal", "kelangkaan"],
    },
  };

  // Sumber berburu barang
  const SUMBER = {
    pasar_subuh: {
      id: "pasar_subuh",
      nama: "Pasar Subuh",
      ikon: "🌅",
      minLevel: 1,
      biayaMasuk: 0,
      biayaEnergi: 1,
      jumlahBarang: 4,
      bonusLangka: 1.0,
      peluangPalsu: 0.15,
      penjual: { nama: "Pedagang Subuh", pengetahuan: 0.35, faktorKeras: 0.85, kesabaran: 5 },
      ket: "Murah dan acak. Banyak barang umum, sesekali ada permata.",
    },
    garage_sale: {
      id: "garage_sale",
      nama: "Garage Sale Warga",
      ikon: "🏡",
      minLevel: 5,
      biayaMasuk: 0,
      biayaEnergi: 1,
      jumlahBarang: 3,
      bonusLangka: 1.35,
      peluangPalsu: 0.08,
      penjual: { nama: "Pemilik Rumah", pengetahuan: 0.18, faktorKeras: 0.72, kesabaran: 6 },
      ket: "Penjual awam soal harga. Peluang untung besar, stok sedikit.",
    },
    gudang_pailit: {
      id: "gudang_pailit",
      nama: "Gudang Pailit (Kotak Misteri)",
      ikon: "📦",
      minLevel: 10,
      biayaMasuk: 0,
      biayaEnergi: 1,
      jumlahBarang: 3,
      bonusLangka: 1.8,
      peluangPalsu: 0.22,
      hargaKotak: 280000,
      isMysteryBox: true,
      penjual: { nama: "Pengurus Gudang", pengetahuan: 0.5, faktorKeras: 1.0, kesabaran: 3 },
      ket: "Beli 1 kotak tertutup berisi 3 barang acak. Isinya baru terlihat setelah dibeli!",
    },
    pengepul: {
      id: "pengepul",
      nama: "Pengepul Langganan",
      ikon: "🚚",
      minLevel: 15,
      biayaMasuk: 25000,
      biayaEnergi: 1,
      jumlahBarang: 4,
      bonusLangka: 2.1,
      peluangPalsu: 0.06,
      penjual: { nama: "Bang Darto (Pengepul)", pengetahuan: 0.78, faktorKeras: 0.96, kesabaran: 4 },
      ket: "Kualitas stabil & peluang langka tinggi, tapi sulit ditawar.",
    },
  };

  // Aksi restorasi di bengkel
  const AKSI_RESTORASI = {
    bersihkan: { nama: "Bersihkan", ikon: "🧹", waktu: 1, biaya: 5000,  risiko: 0.05, naik: 8,  hapusPatina: false, ket: "Aman, mengangkat debu dan kotoran ringan." },
    poles:     { nama: "Poles",     ikon: "✨", waktu: 1, biaya: 10000, risiko: 0.10, naik: 12, hapusPatina: true,  ket: "Membuat mengilap. HATI-HATI: menghapus Patina Asli!" },
    perbaiki:  { nama: "Perbaiki",  ikon: "🔧", waktu: 2, biaya: 25000, risiko: 0.20, naik: 22, hapusPatina: false, ket: "Perbaikan teknis besar, risiko rusak lebih tinggi." },
    repaint:   { nama: "Repaint",   ikon: "🎨", waktu: 3, biaya: 40000, risiko: 0.32, naik: 28, hapusPatina: true,  ket: "Cat ulang total. Menghapus Patina Asli!" },
  };

  // 20 Template barang (mencakup semua 5 rarity & contoh dari dokumen)
  const TEMPLATES = [
    // UMUM (8)
    { id: "gelas_kaleng", nama: "Gelas Kaleng Enamel", ikon: "☕", kategori: "rumah", era: 1982, nilaiDasar: 35000, rarity: "umum", bobotMuncul: 12, bisaPalsu: false, rapuh: false, atributPossible: ["tanda_pabrik", "retak_halus"] },
    { id: "setrika_arang", nama: "Setrika Arang Ayam Jago", ikon: "🔥", kategori: "rumah", era: 1975, nilaiDasar: 65000, rarity: "umum", bobotMuncul: 10, bisaPalsu: false, rapuh: false, atributPossible: ["jenis_logam", "patina"] },
    { id: "kaleng_biskuit", nama: "Kaleng Biskuit Lawas", ikon: "🍪", kategori: "rumah", era: 1978, nilaiDasar: 40000, rarity: "umum", bobotMuncul: 10, bisaPalsu: false, rapuh: false, atributPossible: ["surat_lama", "tahun_awal", "patina"], lore: ["lore_kaleng_1"] },
    { id: "kaset_pop", nama: "Kaset Pita Pop 90-an", ikon: "📼", kategori: "audio", era: 1994, nilaiDasar: 45000, rarity: "umum", bobotMuncul: 12, bisaPalsu: true, rapuh: false, atributPossible: ["segel_pabrik", "tahun_awal"] },
    { id: "lampu_petromaks", nama: "Lampu Badai Petromaks", ikon: "🏮", kategori: "rumah", era: 1980, nilaiDasar: 80000, rarity: "umum", bobotMuncul: 8, bisaPalsu: false, rapuh: true, atributPossible: ["jenis_logam", "retak_halus", "patina"] },
    { id: "walkman_kaset", nama: "Pemutar Kaset Saku", ikon: "🎧", kategori: "elektronik", era: 1992, nilaiDasar: 95000, rarity: "umum", bobotMuncul: 8, bisaPalsu: true, rapuh: true, atributPossible: ["tanda_pabrik", "perbaikan_lama"] },
    { id: "jam_beker", nama: "Jam Beker Besi", ikon: "⏰", kategori: "aksesoris", era: 1985, nilaiDasar: 60000, rarity: "umum", bobotMuncul: 10, bisaPalsu: false, rapuh: false, atributPossible: ["tanda_pabrik", "jenis_logam"] },
    { id: "cangkir_keramik", nama: "Teko Keramik Bunga", ikon: "🫖", kategori: "rumah", era: 1988, nilaiDasar: 55000, rarity: "umum", bobotMuncul: 10, bisaPalsu: true, rapuh: true, atributPossible: ["tanda_pabrik", "retak_halus"] },

    // TIDAK UMUM (5)
    { id: "telepon_putar", nama: "Telepon Putar Antik", ikon: "☎️", kategori: "elektronik", era: 1974, nilaiDasar: 180000, rarity: "tidak_umum", bobotMuncul: 10, bisaPalsu: true, rapuh: false, atributPossible: ["tanda_pabrik", "tabung_asli", "perbaikan_lama"] },
    { id: "jam_dinding_kayu", nama: "Jam Dinding Bandul Kayu", ikon: "🕰️", kategori: "aksesoris", era: 1968, nilaiDasar: 260000, rarity: "tidak_umum", bobotMuncul: 8, bisaPalsu: true, rapuh: true, atributPossible: ["patina", "ukiran_dalam", "perbaikan_lama"] },
    { id: "kamera_saku", nama: "Kamera Saku Analog 35mm", ikon: "📸", kategori: "kamera", era: 1989, nilaiDasar: 220000, rarity: "tidak_umum", bobotMuncul: 10, bisaPalsu: true, rapuh: true, atributPossible: ["tanda_pabrik", "rol_film", "retak_halus"] },
    { id: "sepeda_onthel", nama: "Lampu & Bel Sepeda Onthel", ikon: "🚲", kategori: "aksesoris", era: 1962, nilaiDasar: 240000, rarity: "tidak_umum", bobotMuncul: 7, bisaPalsu: false, rapuh: false, atributPossible: ["jenis_logam", "ukiran_dalam", "patina"] },
    { id: "piringan_dangdut", nama: "Piringan Hitam Klasik", ikon: "💿", kategori: "audio", era: 1979, nilaiDasar: 190000, rarity: "tidak_umum", bobotMuncul: 9, bisaPalsu: true, rapuh: true, atributPossible: ["tahun_awal", "retak_halus", "segel_pabrik"] },

    // LANGKA (4)
    { id: "radio_tabung", nama: "Radio Tabung 1950-an", ikon: "📻", kategori: "elektronik", era: 1955, nilaiDasar: 550000, rarity: "langka", bobotMuncul: 10, bisaPalsu: true, rapuh: true, atributPossible: ["tabung_asli", "segel_pabrik", "stiker_rri", "patina"], lore: ["lore_radio_1"] },
    { id: "mesin_ketik", nama: "Mesin Ketik Portabel", ikon: "⌨️", kategori: "seni", era: 1961, nilaiDasar: 480000, rarity: "langka", bobotMuncul: 9, bisaPalsu: false, rapuh: false, atributPossible: ["tanda_pabrik", "naskah_terlipat", "patina"], lore: ["lore_ketik_1"] },
    { id: "kamera_kodak", nama: "Kamera Lipat Kodak", ikon: "📷", kategori: "kamera", era: 1958, nilaiDasar: 620000, rarity: "langka", bobotMuncul: 8, bisaPalsu: true, rapuh: true, atributPossible: ["rol_film", "tahun_awal", "patina"], lore: ["lore_kodak_1"] },
    { id: "jam_saku_perak", nama: "Jam Saku Perak", ikon: "⏱️", kategori: "aksesoris", era: 1948, nilaiDasar: 590000, rarity: "langka", bobotMuncul: 7, bisaPalsu: true, rapuh: true, atributPossible: ["jenis_logam", "ukiran_dalam", "kelangkaan", "patina"] },

    // EPIK (2)
    { id: "vinyl_band_lokal", nama: "Vinyl Band Lokal Edisi Awal", ikon: "🎶", kategori: "audio", era: 1971, nilaiDasar: 1350000, rarity: "epik", bobotMuncul: 10, bisaPalsu: true, rapuh: true, atributPossible: ["tanda_tangan", "kelangkaan", "tahun_awal"] },
    { id: "lukisan_pemandangan", nama: "Lukisan Pemandangan Polos", ikon: "🖼️", kategori: "seni", era: 1954, nilaiDasar: 1600000, rarity: "epik", bobotMuncul: 8, bisaPalsu: true, rapuh: true, atributPossible: ["tanda_tangan", "perbaikan_lama", "patina"], lore: ["lore_lukisan_1"] },

    // LEGENDARIS (1)
    { id: "keris_pusaka_mini", nama: "Kompas & Peta Pelayaran Tua", ikon: "🧭", kategori: "seni", era: 1912, nilaiDasar: 3800000, rarity: "legendaris", bobotMuncul: 10, bisaPalsu: true, rapuh: true, atributPossible: ["jenis_logam", "ukiran_dalam", "kelangkaan", "patina"] },
  ];

  // Status ekonomi pengunjung/pembeli (memengaruhi anggaran & gaya menawar)
  const STATUS_EKONOMI = {
    miskin: {
      id: "miskin",
      nama: "Miskin",
      badge: "🪙 Miskin",
      pendek: "🪙 Miskin",
      warna: "#4b5563",
      bg: "#e5e7eb",
      anggaranMaks: 160000,
      faktorTawar: [0.60, 0.78],
      peluangLangsung: 0.25,
    },
    menengah: {
      id: "menengah",
      nama: "Menengah",
      badge: "💵 Menengah",
      pendek: "💵 Menengah",
      warna: "#1d4ed8",
      bg: "#dbeafe",
      anggaranMaks: 680000,
      faktorTawar: [0.76, 0.90],
      peluangLangsung: 0.50,
    },
    kaya: {
      id: "kaya",
      nama: "Orang Kaya",
      badge: "💎 Orang Kaya",
      pendek: "💎 Kaya",
      warna: "#92400e",
      bg: "#fde68a",
      anggaranMaks: 12000000,
      faktorTawar: [0.88, 1.02],
      peluangLangsung: 0.75,
    },
  };

  // Tipe pembeli yang datang saat Jaga Lapak
  const PEMBELI = [
    { id: "tukang_kos", nama: "Anak Kos",           pengetahuan: 0.25, statusBobot: { miskin: 70, menengah: 28, kaya: 2 },  preferensi: { rumah: 0.85, elektronik: 0.7, audio: 0.5, kamera: 0.2, seni: 0.15, aksesoris: 0.3 } },
    { id: "anak_muda",  nama: "Kolektor Pemula",    pengetahuan: 0.50, statusBobot: { miskin: 35, menengah: 55, kaya: 10 }, preferensi: { kamera: 0.9, audio: 0.85, aksesoris: 0.7, elektronik: 0.6, seni: 0.4, rumah: 0.25 } },
    { id: "turis",      nama: "Turis Wisatawan",    pengetahuan: 0.30, statusBobot: { miskin: 10, menengah: 60, kaya: 30 }, preferensi: { seni: 0.85, rumah: 0.7, aksesoris: 0.75, kamera: 0.6, audio: 0.5, elektronik: 0.35 } },
    { id: "kafe_retro", nama: "Pemilik Kafe Retro", pengetahuan: 0.55, statusBobot: { miskin: 5,  menengah: 55, kaya: 40 }, preferensi: { elektronik: 0.9, audio: 0.85, rumah: 0.8, seni: 0.7, kamera: 0.5, aksesoris: 0.45 } },
    { id: "kolektor",   nama: "Kolektor Senior",    pengetahuan: 0.88, statusBobot: { miskin: 0,  menengah: 20, kaya: 80 }, preferensi: { seni: 0.95, kamera: 0.9, elektronik: 0.85, aksesoris: 0.85, audio: 0.85, rumah: 0.4 } },
  ];

  // Cerita tersembunyi (Lore) berbasis data
  const LORE = [
    {
      id: "lore_radio_1",
      templateId: "radio_tabung",
      pemicuAtribut: "stiker_rri",
      judul: "Stiker Studio RRI 1957",
      teks: "Di balik panel belakang terdapat stiker servis dari studio siaran RRI daerah, lengkap dengan catatan tangan teknisi tentang siaran malam bersejarah.",
      pilihan: [
        { teks: "Jual langsung ke kolektor (Rp1.500.000)", efek: { uang: 1500000, reputasi: 2, hapusItem: true } },
        { teks: "Sumbangkan ke museum penyiaran (+20 Reputasi)", efek: { reputasi: 20, hapusItem: true } },
        { teks: "Simpan dulu (nilai cerita tetap menempel)", efek: { reputasi: 3 } },
      ],
    },
    {
      id: "lore_ketik_1",
      templateId: "mesin_ketik",
      pemicuAtribut: "naskah_terlipat",
      judul: "Cerpen yang Belum Terbit",
      teks: "Di bawah pita terselip lembar karbon berisi naskah cerpen tahun 1963 dengan nama pena seorang wartawan lokal.",
      pilihan: [
        { teks: "Jual bersama naskah ke pedagang buku (Rp1.100.000)", efek: { uang: 1100000, reputasi: 1, hapusItem: true } },
        { teks: "Serahkan naskah ke perpustakaan kota (+15 Reputasi)", efek: { reputasi: 15, uang: 150000 } },
        { teks: "Biarkan di stok untuk dijual sendiri", efek: { reputasi: 2 } },
      ],
    },
    {
      id: "lore_kodak_1",
      templateId: "kamera_kodak",
      pemicuAtribut: "rol_film",
      judul: "Potret Pasar Sidomulyo 1960",
      teks: "Rol film di dalamnya masih tergulung rapi. Label kecilnya bertuliskan: 'Pasar Sidomulyo, pagi lebaran 1960'.",
      pilihan: [
        { teks: "Cuci & jual ke kolektor foto (Rp1.250.000)", efek: { uang: 1250000, hapusItem: true } },
        { teks: "Pajang salinannya di arsip pasar (+18 Reputasi)", efek: { reputasi: 18 } },
      ],
    },
    {
      id: "lore_kaleng_1",
      templateId: "kaleng_biskuit",
      pemicuAtribut: "surat_lama",
      judul: "Surat Cinta dalam Kaleng",
      teks: "Di dasar kaleng ada seikat surat cinta beramplop kuning dan foto hitam-putih sepasang pengantin muda dengan alamat kampung sebelah.",
      pilihan: [
        { teks: "Kembalikan ke keluarga asalnya (+12 Reputasi)", efek: { reputasi: 12, uang: 50000, hapusItem: true } },
        { teks: "Simpan rapi di dalam kaleng", efek: {} },
      ],
    },
    {
      id: "lore_lukisan_1",
      templateId: "lukisan_pemandangan",
      pemicuAtribut: "tanda_tangan",
      judul: "Tanda Tangan di Balik Cat",
      teks: "Sinar UV menyingkap goresan tanda tangan pelukis maestro daerah yang sempat dikira hilang sejak 1958!",
      pilihan: [
        { teks: "Jual ke galeri swasta (Rp4.200.000)", efek: { uang: 4200000, reputasi: 5, hapusItem: true } },
        { teks: "Pinjamkan/sumbang ke museum seni (+35 Reputasi)", efek: { reputasi: 35, hapusItem: true } },
        { teks: "Pajang sendiri di lapak!", efek: { reputasi: 8 } },
      ],
    },
  ];

  // Upgrade yang bisa dibeli saat Evaluasi Malam
  const UPGRADES = [
    { id: "etalase",     nama: "Meja Lipat Tambahan", ikon: "🪑", maks: 4, hargaDasar: 150000, ket: "+2 Slot Etalase Baru (Pajang lebih banyak)." },
    { id: "lampu_tenda", nama: "Lampu Badai / Tenda", ikon: "🏮", maks: 2, hargaDasar: 90000,  ket: "Buka Lebih Malam (+1 Jam Jaga Lapak)." },
    { id: "bengkel",     nama: "Mesin Poles Karat",   ikon: "⚙️", maks: 3, hargaDasar: 250000, ket: "Zona hijau restorasi lebih lebar & aman." },
    { id: "lidah_emas",  nama: "Skill: Lidah Emas",   ikon: "🗣️", maks: 3, hargaDasar: 120000, ket: "+8 Skill Menawar & harga penjual lebih lunak." },
    { id: "energi",      nama: "Kopi & Istirahat",    ikon: "⚡", maks: 4, hargaDasar: 150000, ket: "+2 Energi Maksimum setiap pagi." },
    { id: "stok",        nama: "Gudang Mini",         ikon: "📦", maks: 4, hargaDasar: 180000, ket: "+4 Kapasitas Stok gudang." },
    { id: "inspeksi",    nama: "Lensa Presisi",       ikon: "🔬", maks: 3, hargaDasar: 250000, ket: "+10% peluang mengungkap atribut tersembunyi." },
  ];

  // Event harian acak
  const EVENTS = [
    { id: "cerah", nama: "Hari Cerah", ikon: "☀️", pengunjungMod: 1.0, ket: "Pasar ramai seperti biasa." },
    { id: "hujan", nama: "Hujan Deras", ikon: "🌧️", pengunjungMod: 0.65, ket: "Pengunjung lebih sedikit dari biasanya." },
    { id: "festival", nama: "Festival Kota", ikon: "🎪", pengunjungMod: 1.5, ket: "Banyak turis dan pembeli datang mencari barang unik!" },
    { id: "viral_kamera", nama: "Film Analog Viral", ikon: "📈", pengunjungMod: 1.15, trenBoost: { kamera: 1.4, audio: 1.2 }, ket: "Harga kamera & audio sedang naik!" },
    { id: "kolektor_datang", nama: "Komunitas Antik Berkunjung", ikon: "🎩", pengunjungMod: 1.3, trenBoost: { seni: 1.35, elektronik: 1.25 }, ket: "Kolektor berburu barang seni & elektronik!" },
  ];

  const FASE = [
    { id: "subuh", nama: "1. Berburu",    label: "BERBURU",    targetStation: "pasar_subuh", note: "Jalan ke Pasar Subuh / Garage Sale, lalu beli barang bekas murah." },
    { id: "pagi",  nama: "2. Inspeksi",   label: "INSPEKSI",   targetStation: "pasar_subuh", note: "Pakai 4 alat (termasuk Lampu UV) untuk cek keaslian & harga asli." },
    { id: "siang", nama: "3. Restorasi",  label: "RESTORASI",  targetStation: "bengkel",     note: "Bersihkan & perbaiki barang di Meja Bengkel agar nilainya naik." },
    { id: "sore",  nama: "4. Jaga Lapak", label: "JAGA LAPAK", targetStation: "etalase",     note: "Pajang barang di Etalase Kamu, atur harga, lalu klik Panggil Pelanggan." },
    { id: "malam", nama: "5. Evaluasi",   label: "EVALUASI",   targetStation: "kasir",       note: "Cicil utang, beli upgrade, lalu tidur untuk lanjut hari berikutnya." },
  ];

  // Pemetaan gambar ilustrasi (barang lain memakai SVG unik ligne-claire di art.js)
  const ITEM_IMAGES = {
    radio_tabung: "assets/item_radio.jpg",
    vinyl_band_lokal: "assets/item_vinyl.jpg",
  };

  const NPC_IMAGES = {
    collector: "assets/npc_collector.jpg",
    woman: "assets/npc_woman.jpg",
  };

  // Index lookup cepat
  const TEMPLATE_MAP = Object.fromEntries(TEMPLATES.map((t) => [t.id, t]));

  return {
    CONFIG,
    KATEGORI,
    RARITY,
    ATRIBUT,
    ALAT,
    SUMBER,
    AKSI_RESTORASI,
    TEMPLATES,
    TEMPLATE_MAP,
    STATUS_EKONOMI,
    PEMBELI,
    LORE,
    UPGRADES,
    EVENTS,
    FASE,
    ITEM_IMAGES,
    NPC_IMAGES,
  };
})();
