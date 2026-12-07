/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * limit.js — Cek status premium & sisa limit harian
 */
import { getLimitStatus, premiumUntilOf, resetLabel, formatDuration } from '../../core/access.js'
import { PREMIUM_PERMANENT } from '../../core/database.js'

export default {
  name: 'limit',
  aliases: ['ceklimit', 'cekprem'],
  tags: 'general',
  description: 'Cek status premium & sisa limit harian kamu',

  async run(ctx) {
    const name = ctx.pushName || 'User'
    const until = premiumUntilOf(ctx.sender, ctx.senderLid)
    const premiumActive = until > Date.now()

    let status
    let limitLine
    if (ctx.isStaff) {
      status = `👑 Staff (${ctx.role})`
      limitLine = '🎫 Limit: *Unlimited*'
    } else if (premiumActive) {
      status = until >= PREMIUM_PERMANENT ? '💎 Premium (permanen)' : `💎 Premium (sisa ${formatDuration(until - Date.now())})`
      limitLine = '🎫 Limit: *Unlimited*'
    } else {
      const l = getLimitStatus(ctx.sender)
      status = '🆓 Free'
      limitLine =
        `🎫 Limit: *${l.remaining}/${l.quota}*${l.bonus ? ` (+${l.bonus} bonus)` : ''}\n` +
        `│ 🔄 Reset: ${resetLabel()} (${formatDuration(l.resetAt - Date.now())} lagi)`
    }

    await ctx.reply(
`╭─🎫「 *LIMIT ${name.toUpperCase()}* 」🎫─╮
│
│ ${status}
│ ${limitLine}
│
│ 💡 Fitur bertanda 💎 khusus premium,
│ bertanda 🎫 makan limit tiap dipakai.
│
╰────────────────────✦╯`,
    )
  },
}
