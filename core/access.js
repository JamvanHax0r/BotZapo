/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * access.js — Logika limit harian & premium (dipakai messageHandler + command premium)
 *
 * Pemakaian di feat:
 *   premium: true   → khusus user premium (staff lolos)
 *   limit: true     → makan 1 limit per request
 *   limit: 3        → makan 3 limit per request
 *   group: true     → cuma bisa dipakai di grup (diurus messageHandler)
 *
 * User free dapat config.limit.free limit per hari, reset otomatis tiap jam
 * config.limit.resetHourWIB (default 09.00 WIB). Premium & staff gak kena limit.
 * Selain jatah harian ada limit BONUS (dari .daily / .redeem) yang gak kedaluwarsa:
 * jatah harian dipakai dulu, baru bonus.
 * Reset dihitung "lazy" dari window hari — tanpa cron, tanpa cache di memori.
 */
import config from '../config.js'
import { getUser, getLimitUsed, getBonusLimit, consumeLimit, refundLimit } from './database.js'

const HOUR = 3_600_000
const DAY = 24 * HOUR
const WIB_OFFSET_HOURS = 7

// Batas hari dalam UTC = jam reset WIB dikurangi 7 jam (09.00 WIB = 02.00 UTC)
const resetOffsetMs = () => (((config.limit.resetHourWIB - WIB_OFFSET_HOURS) % 24) + 24) % 24 * HOUR

/** ID window harian saat ini. Berganti tepat di jam reset. */
export const limitWindow = (now = Date.now()) => Math.floor((now - resetOffsetMs()) / DAY)

/** Timestamp (ms) reset limit berikutnya. */
export const nextLimitReset = (now = Date.now()) => (limitWindow(now) + 1) * DAY + resetOffsetMs()

export const resetLabel = () => `${String(config.limit.resetHourWIB).padStart(2, '0')}.00 WIB`

/** 93_600_000 → "1 hari 2 jam" / "3 jam 12 menit" / "5 menit" */
export function formatDuration(ms) {
  const totalMin = Math.max(1, Math.ceil(ms / 60_000))
  const d = Math.floor(totalMin / 1440)
  const h = Math.floor((totalMin % 1440) / 60)
  const m = totalMin % 60
  const parts = []
  if (d) parts.push(`${d} hari`)
  if (h) parts.push(`${h} jam`)
  if (m && !d) parts.push(`${m} menit`)
  return parts.join(' ') || '1 menit'
}

/** limit: true → 1, limit: 3 → 3, selain itu 0 (tanpa limit). */
export function limitCost(feature) {
  const l = feature?.limit
  if (!l) return 0
  if (l === true) return 1
  return Math.max(1, Math.floor(Number(l)) || 1)
}

/** Sisa limit user free: jatah harian + bonus. */
export function getLimitStatus(jid) {
  const quota = config.limit.free
  const used = getLimitUsed(jid, limitWindow())
  const bonus = getBonusLimit(jid)
  const remaining = Math.max(quota - used, 0)
  return { quota, used, remaining, bonus, total: remaining + bonus, resetAt: nextLimitReset() }
}

/**
 * Potong limit sebelum feature dijalankan. Selalu memasang ctx.refundLimit()
 * (aman dipanggil kapan saja, cuma balikin sekali, no-op kalau gak ada yang dipotong).
 * Return { ok: true } atau { ok: false, message }.
 */
export function chargeLimit(ctx, feature) {
  let charged = null
  const window = limitWindow()

  ctx.refundLimit = () => {
    if (!charged) return false
    refundLimit(ctx.sender, charged, window)
    charged = null
    return true
  }

  const cost = limitCost(feature)
  if (!cost || ctx.isPremium) return { ok: true } // premium & staff kebal limit

  const quota = config.limit.free
  const res = consumeLimit(ctx.sender, cost, quota, window)
  if (res.ok) {
    charged = { fromQuota: res.fromQuota, fromBonus: res.fromBonus }
    return { ok: true }
  }

  const p = ctx.prefix || config.mainPrefix
  const remaining = Math.max(quota - res.used, 0)
  const bonusInfo = res.bonus ? ` (+${res.bonus} bonus)` : ''
  const ways =
    `🎁 Klaim *${p}daily* tiap hari\n` +
    `🔁 Tukar gold jadi limit: *${p}tukarlimit*\n` +
    `🎟️ Punya kode? *${p}redeem KODE*\n` +
    `💎 Mau bebas limit? *${p}premium*`

  // Bahkan dengan jatah harian penuh + bonus yang dimiliki, tetap gak akan cukup
  if (cost > quota + res.bonus) {
    return {
      ok: false,
      message: `🎫 Fitur ini butuh *${cost}* limit per request, lebih besar dari jatah harian user free (*${quota}*)${bonusInfo}.\n\n${ways}`,
    }
  }

  return {
    ok: false,
    message:
      `🎫 *Limit kamu gak cukup!*\n\nFitur ini butuh *${cost}* limit, sisa limit kamu *${remaining}/${quota}*${bonusInfo}.\n` +
      `🔄 Jatah harian reset jam *${resetLabel()}* (${formatDuration(nextLimitReset() - Date.now())} lagi).\n\n${ways}`,
  }
}

/** Dipakai buat cek premium dari row DB (nomor / LID). Staff dianggap premium di messageHandler. */
export function premiumUntilOf(jid, lidJid) {
  const a = getUser(jid)?.premium_until || 0
  const b = lidJid ? getUser(lidJid)?.premium_until || 0 : 0
  return Math.max(a, b)
}

const UNIT_MS = { h: 3_600_000, d: 86_400_000, w: 7 * 86_400_000, b: 30 * 86_400_000 }

/** "30d" | "12h" | "2w" | "1b" (bulan = 30 hari) → ms. "perm" → null (permanen). undefined kalau formatnya salah. */
export function parseDuration(raw) {
  const v = String(raw ?? '').toLowerCase().trim()
  if (['perm', 'permanen', 'permanent', 'forever'].includes(v)) return null
  const m = v.match(/^(\d+)\s*(h|d|w|b)$/)
  if (!m) return undefined
  const ms = Number(m[1]) * UNIT_MS[m[2]]
  return ms > 0 ? ms : undefined
}

/** 1793375152743 → "30 Okt 2026, 12.55 WIB" ; permanen → "permanen" */
export function formatWIB(ms) {
  if (ms >= 9_999_999_999_999) return 'permanen'
  return new Date(ms).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'
}
