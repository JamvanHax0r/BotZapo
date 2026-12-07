/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * config.js — Centralized configuration untuk FionyVerse
 */

export default {
  botName: 'FionyVerse',

  auth: {
    method: 'auto',
    customCode: 'JHXFNY48',
    useCustomCode: true,
    pairingNumber: '',
  },

  prefixes: ['.', '!', '/', '#', ',', '😁', '🦅'],
  mainPrefix: '.',

  staff: [
    { number: '62895405449333', role: 'owner', label: 'JamvanHax0r • Developer' },
    { number: '13126001646', role: 'owner', label: 'JHPremix • Developer' },
    { number: '212706611366', lid: '203186329669748', role: 'owner', label: 'Arip • Owner' },
    { number: '6289698133663', role: 'admin', label: 'XN • Staff Admin' },
  ],

  // Fitur grup yang butuh on/off (permission admin/staff)
  toggleable: ['welcome', 'bye', 'antilink', 'game'],

  // BLACKLIST domain antilink (default; bisa di-override per grup).
  // Selain daftar ini = boleh. Yang di daftar = dihapus.
  antilink: {
    defaultBlacklist: 'wa.me,chat.whatsapp.com,t.me,telegram.me,whatsapp.com/channel',
  },

  sticker: {
    packName: 'Made with',
    author: 'Fiony Bot♡',
    withExif: true,
    maxVideoSeconds: 10
  },

  antiSpam: {
    enabled: true,
    max: 5,
    windowMs: 10_000,
    muteMs: 30_000
  },
  cooldown: 3000,

  // Limit harian user free — reset otomatis tiap hari jam 09.00 WIB.
  // Di feat tinggal tulis `limit: true` (= 1 limit/request) atau `limit: 3`.
  // Premium & staff (owner/admin) tidak kena limit.
  limit: {
    free: 10,
    resetHourWIB: 9,
  },

  // Hadiah .daily (reset barengan limit: 09.00 WIB). Skala RPG: quest harian = 20 gold / 10 xp.
  // Hadiah naik +streakBonusPct% per hari berturut-turut sampai hari ke-streakMax; premium dapat x premiumMultiplier.
  daily: {
    gold: 100,
    xp: 30,
    limit: 3, // limit bonus (gak kedaluwarsa), sengaja kecil biar gak bisa di-farm
    streakMax: 7,
    streakBonusPct: 10,
    premiumMultiplier: 2,
  },

  // Kurs .tukarlimit (gold → limit bonus). Sengaja mahal biar ada perjuangan; turunkan kalau kemahalan.
  exchange: {
    goldPerLimit: 500,
  },

  // Isi sendiri ya! Ini yang muncul di command .premium
  premium: {
    plans: [
      { name: '7 Hari', price: 'Rp 5.000' },
      { name: '30 Hari', price: 'Rp 20.000' },
      { name: 'Permanen', price: 'Rp 100.000' },
    ],
    perks: [
      'Bebas limit harian (unlimited)',
      'Akses semua fitur khusus premium 💎',
      'Hadiah .daily x2',
    ],
    payment: 'DANA / OVO / SPAY — hubungi owner buat detail pembayaran',
    contact: 'wa.me/62895405449333',
  },

  autoRead: true,
  typingPresence: true,

  // Hot Reload — auto reload command di feat/ tiap ada file baru/edit/hapus.
  // Gak perlu restart bot/server, gak perlu ketik .reload manual lagi.
  hotReload: {
    enabled: true,
    debounceMs: 400,   // jeda nunggu (ms) biar gak reload berkali-kali pas nyimpen beruntun
    notifyOwner: true, // kirim WA ke owner tiap kali hot reload kejadian
  },

  // React Channel — auto-react postingan baru di channel khusus bot,
  // + command .rch buat react manual ke postingan channel manapun.
  reactChannel: {
    enabled: true,
    dedicatedChannelUrl: 'https://whatsapp.com/channel/0029Vb5blhMEawdx2QFALZ1D',
    emojis: ['🔥', '❤️', '😍', '👍', '😂', '🥳', '💯', '✨'],
  },

  messages: {
    wait: '⏳ Tunggu sebentar ya, Kak...',
    error: '😵 Terjadi kesalahan, harap coba kembali nanti',
    ownerOnly: '🚫 Fitur ini khusus OWNER!',
    adminOnly: '🚫 Fitur ini khusus ADMIN!',
    groupOnly: '🚫 Fitur ini khusus GRUP!',
    premiumOnly: '💎 Fitur ini khusus user *Premium*. Hubungi owner bot buat upgrade ya!',
  },

  logLevel: 'info',
  libraryLogLevel: 'error',
}
