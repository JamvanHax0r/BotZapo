/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * schema.js — Definisi currency types buat sistem reward.
 */

export const CURRENCY = {
  GOLD: 'gold',    // Mata uang utama (jual/beli, bisa ditukar jadi limit lewat .tukarlimit)
  XP: 'xp',        // Experience points (naikin level karakter RPG)
  GEMS: 'gems',    // Premium currency (rare)
}

// Hadiah per jawaban benar. Gold ke dompet, XP ke karakter RPG.
export const REWARD_PRESETS = {
  tebakkata: { gold: 10, xp: 5, gems: 0 },
  math: { gold: 15, xp: 8, gems: 0 },
  // Nanti tinggal tambah game lain di sini bray
}
