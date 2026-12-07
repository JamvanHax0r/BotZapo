/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * kode.js — Kelola kode redeem (khusus owner): buatkode / listkode / hapuskode
 */
import { randomBytes } from 'node:crypto'
import { createCode, codeExists, listCodes, deleteCode, deleteSpentCodes, REDEEM_TYPES } from '../../core/database.js'
import { parseDuration, formatDuration, formatWIB } from '../../core/access.js'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789' // tanpa 0/O/1/I biar gak ketuker
const MAX_BATCH = 50

function generateCode() {
  const pick = (n) => Array.from(randomBytes(n), (b) => ALPHABET[b % ALPHABET.length]).join('')
  return `FIONY-${pick(4)}-${pick(4)}`
}

function describeReward({ type, value }) {
  if (type === 'prem') return `💎 Premium ${value < 0 ? 'permanen' : formatDuration(value)}`
  if (type === 'limit') return `🎫 ${value} limit bonus`
  if (type === 'gems') return `💎 ${value} gems`
  if (type === 'xp') return `⭐ ${value} XP karakter`
  return `💰 ${value} gold`
}

const getFlag = (text, name) => text.match(new RegExp(`--${name}(?:\\s+|=)(\\S+)`, 'i'))?.[1]
const stripFlags = (text) => text.replace(/--\w+(?:\s+|=)\S+/g, ' ').trim()

function chunk(lines, max = 3500) {
  const out = []
  let cur = ''
  for (const line of lines) {
    if (cur && cur.length + line.length + 1 > max) {
      out.push(cur)
      cur = ''
    }
    cur += (cur ? '\n' : '') + line
  }
  if (cur) out.push(cur)
  return out
}

function usage(p) {
  return (
    `🎟️ *BUAT KODE REDEEM*\n\n` +
    `${p} prem 7d\n${p} limit 20 --max 10\n${p} gold 5000 --exp 3d\n${p} xp 300\n${p} gems 5\n${p} prem 30d --jumlah 5\n${p} limit 10 --kode NATAL2026 --max 100\n\n` +
    `Jenis: *prem* (durasi: h/d/w/b/perm), *limit*, *gold*, *gems*, *xp* (XP karakter RPG) — isi dengan jumlah\n` +
    `Opsi: *--max N* maks klaim (default 1, 0 = tanpa batas) • *--exp 3d* kedaluwarsa • *--jumlah N* bikin banyak (maks ${MAX_BATCH}) • *--kode XXXX* kode sendiri`
  )
}

export default {
  name: 'buatkode',
  aliases: ['listkode', 'hapuskode'],
  tags: 'owner',
  owner: true,
  description: 'Buat / lihat / hapus kode redeem',

  async run(ctx) {
    const p = `${ctx.prefix}${ctx.command}`

    if (ctx.command === 'listkode') {
      const rows = listCodes()
      if (!rows.length) return ctx.reply('🎟️ Belum ada kode redeem.')
      const lines = rows.map((r) => {
        const exp = r.expires_at ? (r.expires_at < Date.now() ? ' ⌛expired' : ` • s/d ${formatWIB(r.expires_at)}`) : ''
        return `• ${r.code}\n   ${describeReward(r)} • ${r.used}/${r.max_uses || '∞'}${exp}`
      })
      const parts = chunk(lines)
      for (const [i, part] of parts.entries()) {
        await ctx.reply(`${i === 0 ? `🎟️ *KODE REDEEM (${rows.length})*\n\n` : ''}${part}`)
      }
      return
    }

    if (ctx.command === 'hapuskode') {
      const arg = String(ctx.args[0] ?? '').trim().toUpperCase()
      if (!arg) return ctx.reply(`Format:\n• ${p} KODE\n• ${p} habis  (hapus semua kode yang sudah habis/kedaluwarsa)`)
      if (arg === 'HABIS') return ctx.reply(`🗑️ ${deleteSpentCodes()} kode yang habis/kedaluwarsa dihapus.`)
      return ctx.reply(deleteCode(arg) ? `🗑️ Kode *${arg}* dihapus.` : `⚠️ Kode *${arg}* tidak ditemukan.`)
    }

    // buatkode <jenis> <nilai> [--max N] [--exp 3d] [--jumlah N] [--kode XXXX]
    const text = ctx.text ?? ''
    const [type, valueRaw] = stripFlags(text).split(/\s+/)
    if (!REDEEM_TYPES.includes(type) || !valueRaw) return ctx.reply(usage(p))

    let value
    if (type === 'prem') {
      const ms = parseDuration(valueRaw)
      if (ms === undefined) return ctx.reply(`⚠️ Durasi gak valid.\nContoh: ${p} prem 7d  (h/d/w/b/perm)`)
      value = ms === null ? -1 : ms
    } else {
      value = Math.floor(Number(valueRaw))
      if (!Number.isFinite(value) || value <= 0) return ctx.reply(`⚠️ Jumlah harus angka positif.\nContoh: ${p} ${type} 20`)
    }

    const maxRaw = getFlag(text, 'max')
    const maxUses = maxRaw === undefined ? 1 : Math.floor(Number(maxRaw))
    if (!Number.isFinite(maxUses) || maxUses < 0) return ctx.reply('⚠️ --max harus angka (0 = tanpa batas).')

    let expiresAt = 0
    const expRaw = getFlag(text, 'exp')
    if (expRaw !== undefined) {
      const ms = parseDuration(expRaw)
      if (!ms) return ctx.reply('⚠️ --exp gak valid. Contoh: --exp 3d')
      expiresAt = Date.now() + ms
    }

    const amount = Math.min(Math.max(Math.floor(Number(getFlag(text, 'jumlah') ?? 1)) || 1, 1), MAX_BATCH)

    const custom = getFlag(text, 'kode')?.toUpperCase()
    if (custom) {
      if (amount > 1) return ctx.reply('⚠️ --kode (kode sendiri) cuma bisa buat 1 kode, jangan dipadukan dengan --jumlah.')
      if (!/^[A-Z0-9_-]{4,32}$/.test(custom)) return ctx.reply('⚠️ Kode sendiri: 4-32 karakter, huruf/angka/-/_ saja.')
      if (codeExists(custom)) return ctx.reply(`⚠️ Kode *${custom}* sudah ada.`)
    }

    const codes = []
    for (let i = 0; i < amount; i++) {
      let code = custom
      while (!code || codeExists(code)) code = generateCode()
      createCode({ code, type, value, maxUses, expiresAt })
      codes.push(code)
    }

    await ctx.reply(
      `🎟️ *${amount > 1 ? `${amount} KODE` : 'KODE'} REDEEM DIBUAT*\n\n` +
        '```' + codes.join('\n') + '```\n\n' +
        `🎁 Hadiah: ${describeReward({ type, value })}\n` +
        `👥 Maks klaim/kode: ${maxUses || 'tanpa batas'}\n` +
        `⌛ Kedaluwarsa: ${expiresAt ? formatWIB(expiresAt) : 'tidak ada'}`,
    )
  },
}
