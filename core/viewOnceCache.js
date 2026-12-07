/**
 * viewOnceCache.js — Simpan pesan View Once yang masuk ke bot (by stanzaId).
 * Dipakai fitur .rvo kalau reply dari WA Bisnis datang tanpa media key/URL.
 * Yang disimpan cuma metadata media (kecil), bukan bytes-nya.
 */
import { logger } from './logger.js'

const MEDIA_KEYS = ['imageMessage', 'videoMessage', 'audioMessage']
const store = new Map()

// Cari node media (image/video/audio) di kedalaman berapa pun, sekalian cek flag viewOnce / wrapper-nya
function findMedia(node, viaWrapper = false, depth = 0) {
  if (!node || typeof node !== 'object' || depth > 6) return null
  for (const k of Object.keys(node)) {
    const v = node[k]
    if (!v || typeof v !== 'object') continue
    if (k === 'contextInfo' || k === 'quotedMessage') continue // quote bukan pesan aslinya
    if (MEDIA_KEYS.includes(k)) {
      if (viaWrapper || v.viewOnce === true) return { [k]: v }
      continue
    }
    const found = findMedia(v, viaWrapper || /^viewOnceMessage/i.test(k), depth + 1)
    if (found) return found
  }
  return null
}

export function cacheViewOnce(event) {
  try {
    const id = event?.key?.id
    const media = id ? findMedia(event.message) : null
    if (media) store.set(id, media)

    // log debug sementara: semua pesan NON-teks (biar kelihatan VO masuk ke bot dalam bentuk apa)
    const m = event?.message ?? {}
    const isText = m.conversation !== undefined || m.extendedTextMessage !== undefined
    if (media || !isText) {
      logger.info(`VO-debug: id=${id} event=[${Object.keys(event ?? {})}] msg=[${Object.keys(m)}] tersimpan=${!!media} total=${store.size}`)
    }
  } catch (err) {
    logger.warn(`VO-cache error: ${err?.message ?? err}`)
  }
}

export function getViewOnce(stanzaId) {
  return stanzaId ? store.get(stanzaId) ?? null : null
}

export function viewOnceCacheSize() {
  return store.size
}
