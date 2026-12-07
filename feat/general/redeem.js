/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * redeem.js — Tukar kode redeem jadi premium / limit bonus / gold
 */
import { redeemCode, getBalance } from '../../core/database.js'
import { gainXp } from '../../core/rpg.js'
import { getLimitStatus, premiumUntilOf, formatWIB, formatDuration } from '../../core/access.js'

const REASONS = {
  notfound: '❌ Kode tidak ditemukan. Cek lagi penulisannya ya.',
  expired: '⌛ Kode ini sudah kedaluwarsa.',
  full: '🚫 Kode ini sudah habis dipakai.',
  already: '⚠️ Kamu sudah pernah klaim kode ini.',
  nochar: '⚔️ Kode ini hadiahnya XP karakter RPG, tapi kamu belum punya karakter. Buat karakter dulu, lalu klaim lagi (kodenya belum terpakai).',
}

export default {
  name: 'redeem',
  aliases: ['kode', 'redeemcode'],
  tags: 'general',
  cooldown: 5000, // anti tebak-tebak kode
  description: 'Tukar kode redeem jadi hadiah (premium/limit/gold/gems/XP)',

  async run(ctx) {
    const code = String(ctx.args[0] ?? '').trim().toUpperCase()
    if (!code) return ctx.reply(`🎟️ Format: *${ctx.prefix}${ctx.command} KODE*\nContoh: ${ctx.prefix}${ctx.command} FIONY-ABCD-1234`)

    const res = redeemCode(ctx.sender, code, (jid, amount) => gainXp(jid, amount))
    if (!res.ok) return ctx.reply(REASONS[res.reason])

    const { type, value } = res.row
    let reward
    if (type === 'prem') {
      const until = premiumUntilOf(ctx.sender, ctx.senderLid)
      reward =
        `💎 *Premium* ${value < 0 ? 'permanen' : formatDuration(value)}\n` +
        `⏳ Aktif sampai: ${formatWIB(until)}`
    } else if (type === 'limit') {
      reward = `🎫 *+${value} Limit bonus*\nTotal bonus kamu: ${getLimitStatus(ctx.sender).bonus}`
    } else if (type === 'gems') {
      reward = `💎 *+${value} Gems*\nTotal gems kamu: ${getBalance(ctx.sender).gems}`
    } else if (type === 'xp') {
      const { char, leveledUp } = res.xp
      reward = `⭐ *+${value} XP*\nLevel karakter: ${char.level}${leveledUp ? '\n🎉 *LEVEL UP!*' : ''}`
    } else {
      reward = `💰 *+${value} Gold*\nSaldo kamu: ${getBalance(ctx.sender).gold}`
    }

    await ctx.reply(`🎉 *KODE BERHASIL DIKLAIM!*\n\n${reward}`)
  },
}
