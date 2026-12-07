/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * database.js — Database abstraction untuk FionyVerse
 * [UPDATE AND FIX BELOW]
 *
 * Wallet reward (gold/xp/gems) = SATU dompet buat seluruh ekonomi RPG.
 */
import Database from 'better-sqlite3'
import fs from 'node:fs'
import { logger } from './logger.js'

const sessionDir = './session'
if (!fs.existsSync(sessionDir)) {
  fs.mkdirSync(sessionDir, { recursive: true })
}

const db = new Database(`${sessionDir}/users.sqlite`)

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    jid TEXT PRIMARY KEY,
    name TEXT,
    first_seen INTEGER,
    last_seen INTEGER,
    command_count INTEGER DEFAULT 0,
    banned INTEGER DEFAULT 0,
    gold INTEGER DEFAULT 0,
    xp INTEGER DEFAULT 0,
    gems INTEGER DEFAULT 0
  )
`)

try { db.exec(`ALTER TABLE users ADD COLUMN gold INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN xp INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN gems INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN premium_until INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN limit_used INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN limit_window INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN limit_bonus INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN daily_window INTEGER DEFAULT 0`) } catch {}
try { db.exec(`ALTER TABLE users ADD COLUMN daily_streak INTEGER DEFAULT 0`) } catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS redeem_codes (
    code TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    value INTEGER NOT NULL,
    max_uses INTEGER DEFAULT 1,
    used INTEGER DEFAULT 0,
    expires_at INTEGER DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS redeem_claims (
    code TEXT NOT NULL,
    jid TEXT NOT NULL,
    claimed_at INTEGER NOT NULL,
    PRIMARY KEY (code, jid)
  );
`)

export function getUser(jid) {
  return db.prepare('SELECT * FROM users WHERE jid = ?').get(jid)
}

export function touchUser(jid, name) {
  const now = Date.now()
  const existing = getUser(jid)

  if (!existing) {
    db.prepare(
      'INSERT INTO users (jid, name, first_seen, last_seen, command_count, banned, gold, xp, gems) VALUES (?, ?, ?, ?, 0, 0, 0, 0, 0)'
    ).run(jid, name ?? null, now, now)
  } else {
    db.prepare(
      'UPDATE users SET last_seen = ?, name = COALESCE(?, name) WHERE jid = ?'
    ).run(now, name ?? null, jid)
  }

  return getUser(jid)
}

export function incrementCommand(jid) {
  db.prepare('UPDATE users SET command_count = command_count + 1 WHERE jid = ?').run(jid)
}

export function setBanned(jid, banned) {
  const res = db.prepare('UPDATE users SET banned = ? WHERE jid = ?').run(banned ? 1 : 0, jid)
  return res.changes > 0
}

export function topUsers(limit = 10) {
  return db.prepare('SELECT * FROM users ORDER BY command_count DESC LIMIT ?').all(limit)
}

export function totalUsers() {
  return db.prepare('SELECT COUNT(*) AS c FROM users').get().c
}

/* ---------- [UPDATE] Wallet RPG (satu dompet) ---------- */

export function getBalance(jid) {
  touchUser(jid, null)
  const row = db.prepare('SELECT gold, xp, gems FROM users WHERE jid = ?').get(jid)
  return { gold: row.gold, xp: row.xp, gems: row.gems }
}

export function addReward(jid, { gold = 0, xp = 0, gems = 0 } = {}) {
  touchUser(jid, null)
  db.prepare(
    'UPDATE users SET gold = gold + ?, xp = xp + ?, gems = gems + ? WHERE jid = ?'
  ).run(gold, xp, gems, jid)
  return getBalance(jid)
}

/** [FIX] Bayar pakai gold. null kalau gak cukup. */
export function spendGold(jid, amount) {
  touchUser(jid, null)
  const row = db.prepare('SELECT gold FROM users WHERE jid = ?').get(jid)
  if (!row || row.gold < amount) return null
  db.prepare('UPDATE users SET gold = gold - ? WHERE jid = ?').run(amount, jid)
  return getBalance(jid)
}

export function topByXP(limit = 10) {
  return db.prepare('SELECT * FROM users ORDER BY xp DESC LIMIT ?').all(limit)
}

export function topByGold(limit = 10) {
  return db.prepare('SELECT * FROM users ORDER BY gold DESC LIMIT ?').all(limit)
}

/* ---------- Premium & Limit ---------- */
// Cek kedaluwarsa dilakukan saat dibaca (premium_until > sekarang), jadi gak perlu timer/cron.

export const PREMIUM_PERMANENT = 9_999_999_999_999

export function isPremiumRow(row) {
  return Boolean(row) && row.premium_until > Date.now()
}

/** Tambah premium. durationMs = null → permanen. Kalau masih aktif, durasi ditambah di belakang. */
export function addPremium(jid, durationMs) {
  const row = getUser(jid) ?? touchUser(jid, null)
  const base = Math.max(Date.now(), row.premium_until || 0)
  const until = durationMs == null ? PREMIUM_PERMANENT : Math.min(base + durationMs, PREMIUM_PERMANENT)
  db.prepare('UPDATE users SET premium_until = ? WHERE jid = ?').run(until, jid)
  return until
}

export function delPremium(jid) {
  const res = db.prepare('UPDATE users SET premium_until = 0 WHERE jid = ? AND premium_until > 0').run(jid)
  return res.changes > 0
}

export function listPremium() {
  return db
    .prepare('SELECT jid, name, premium_until FROM users WHERE premium_until > ? ORDER BY premium_until ASC')
    .all(Date.now())
}

/** Pemakaian limit di window tertentu (window lama = 0, reset lazy tanpa cron). */
export function getLimitUsed(jid, window) {
  const row = db.prepare('SELECT limit_used, limit_window FROM users WHERE jid = ?').get(jid)
  return row && row.limit_window === window ? row.limit_used : 0
}

/**
 * Potong limit secara atomik (better-sqlite3 sinkron). Jatah harian dipakai dulu, baru limit bonus.
 * ok=false kalau total (sisa jatah + bonus) gak cukup. Kalau ok, fromQuota/fromBonus dipakai buat refund.
 */
export function consumeLimit(jid, cost, quota, window) {
  const row = db.prepare('SELECT limit_used, limit_window, limit_bonus FROM users WHERE jid = ?').get(jid)
  const used = row && row.limit_window === window ? row.limit_used : 0
  const bonus = row?.limit_bonus || 0
  const quotaLeft = Math.max(quota - used, 0)

  if (!row || quotaLeft + bonus < cost) return { ok: false, used, bonus }

  const fromQuota = Math.min(quotaLeft, cost)
  const fromBonus = cost - fromQuota
  db.prepare('UPDATE users SET limit_used = ?, limit_window = ?, limit_bonus = ? WHERE jid = ?').run(
    used + fromQuota,
    window,
    bonus - fromBonus,
    jid,
  )
  return { ok: true, used: used + fromQuota, bonus: bonus - fromBonus, fromQuota, fromBonus }
}

/** Balikin limit ke tempat asalnya. Jatah harian cuma dibalikin kalau masih di window yang sama. */
export function refundLimit(jid, { fromQuota = 0, fromBonus = 0 }, window) {
  db.prepare(
    `UPDATE users SET
       limit_used = CASE WHEN limit_window = ? THEN MAX(limit_used - ?, 0) ELSE limit_used END,
       limit_bonus = limit_bonus + ?
     WHERE jid = ?`,
  ).run(window, fromQuota, fromBonus, jid)
}

/** Tambah limit bonus (gak kedaluwarsa, gak ikut reset harian). Return saldo bonus terbaru. */
export function addBonusLimit(jid, amount) {
  touchUser(jid, null)
  db.prepare('UPDATE users SET limit_bonus = limit_bonus + ? WHERE jid = ?').run(amount, jid)
  return getBonusLimit(jid)
}

export function getBonusLimit(jid) {
  return db.prepare('SELECT limit_bonus FROM users WHERE jid = ?').get(jid)?.limit_bonus || 0
}

/* ---------- Daily ---------- */

export function getDaily(jid) {
  touchUser(jid, null)
  const row = db.prepare('SELECT daily_window, daily_streak FROM users WHERE jid = ?').get(jid)
  return { window: row.daily_window || 0, streak: row.daily_streak || 0 }
}

export function setDaily(jid, window, streak) {
  db.prepare('UPDATE users SET daily_window = ?, daily_streak = ? WHERE jid = ?').run(window, streak, jid)
}

/* ---------- Redeem code ---------- */
// type: 'prem' (value = durasi ms, -1 = permanen) | 'limit' (limit bonus) | 'gold' | 'gems' | 'xp' (XP karakter RPG)

export const REDEEM_TYPES = ['prem', 'limit', 'gold', 'gems', 'xp']

export function createCode({ code, type, value, maxUses = 1, expiresAt = 0 }) {
  db.prepare(
    'INSERT INTO redeem_codes (code, type, value, max_uses, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(code, type, value, maxUses, expiresAt, Date.now())
}

export function codeExists(code) {
  return Boolean(db.prepare('SELECT 1 FROM redeem_codes WHERE code = ?').get(code))
}

export function listCodes() {
  return db.prepare('SELECT * FROM redeem_codes ORDER BY created_at DESC').all()
}

export function deleteCode(code) {
  db.prepare('DELETE FROM redeem_claims WHERE code = ?').run(code)
  return db.prepare('DELETE FROM redeem_codes WHERE code = ?').run(code).changes > 0
}

/** Hapus kode yang sudah habis dipakai atau kedaluwarsa. Return jumlah yang dihapus. */
export function deleteSpentCodes() {
  const rows = db
    .prepare('SELECT code FROM redeem_codes WHERE (max_uses > 0 AND used >= max_uses) OR (expires_at > 0 AND expires_at < ?)')
    .all(Date.now())
  for (const { code } of rows) deleteCode(code)
  return rows.length
}

/**
 * Klaim kode dalam SATU transaksi: cek + catat klaim + terapkan hadiah.
 * Dua orang klaim barengan gak bakal nembus max_uses.
 * applyXp(jid, value) disuplai pemanggil (XP itu milik karakter RPG di rpg.sqlite); harus mengembalikan
 * { char, leveledUp }. Kalau user belum punya karakter, seluruh klaim dibatalkan (kode gak terpakai).
 * Return { ok: true, row, xp } | { ok: false, reason: 'notfound' | 'expired' | 'full' | 'already' | 'nochar' }
 */
export const redeemCode = db.transaction((jid, code, applyXp) => {
  const row = db.prepare('SELECT * FROM redeem_codes WHERE code = ?').get(code)
  if (!row) return { ok: false, reason: 'notfound' }
  if (row.expires_at && row.expires_at < Date.now()) return { ok: false, reason: 'expired' }
  if (row.max_uses && row.used >= row.max_uses) return { ok: false, reason: 'full' }
  if (db.prepare('SELECT 1 FROM redeem_claims WHERE code = ? AND jid = ?').get(code, jid)) {
    return { ok: false, reason: 'already' }
  }

  touchUser(jid, null)

  // XP: cek karakter DULU supaya klaim gagal tanpa menghabiskan kode
  let xp = null
  if (row.type === 'xp') {
    xp = applyXp?.(jid, row.value)
    if (!xp?.char) return { ok: false, reason: 'nochar' }
  }

  db.prepare('INSERT INTO redeem_claims (code, jid, claimed_at) VALUES (?, ?, ?)').run(code, jid, Date.now())
  db.prepare('UPDATE redeem_codes SET used = used + 1 WHERE code = ?').run(code)

  if (row.type === 'prem') addPremium(jid, row.value < 0 ? null : row.value)
  else if (row.type === 'limit') addBonusLimit(jid, row.value)
  else if (row.type === 'gold') addReward(jid, { gold: row.value })
  else if (row.type === 'gems') addReward(jid, { gems: row.value })

  return { ok: true, row, xp }
})
