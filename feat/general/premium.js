/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * premium.js — Info paket premium, harga, dan cara beli (isi di config.js → premium)
 */
import config from '../../config.js'
import { getLimitStatus, premiumUntilOf, formatWIB, formatDuration } from '../../core/access.js'

export default {
  name: 'premium',
  aliases: ['upgrade', 'daftarharga'],
  tags: 'general',
  description: 'Info paket premium, harga & cara beli',

  async run(ctx) {
    const c = config.premium
    const p = ctx.prefix

    let status
    if (ctx.isStaff) status = '👑 Staff — semua fitur terbuka'
    else {
      const until = premiumUntilOf(ctx.sender, ctx.senderLid)
      if (until > Date.now()) {
        status = until >= 9_999_999_999_999 ? '💎 Premium (permanen)' : `💎 Premium sampai ${formatWIB(until)} (${formatDuration(until - Date.now())} lagi)`
      } else {
        const l = getLimitStatus(ctx.sender)
        status = `🆓 Free — sisa limit ${l.remaining}/${l.quota}${l.bonus ? ` (+${l.bonus} bonus)` : ''}`
      }
    }

    const perks = c.perks.map((x) => `│ • ${x}`).join('\n')
    const plans = c.plans.map((x) => `│ • *${x.name}* — ${x.price}`).join('\n')

    await ctx.reply(
`╭─💎「 *${config.botName.toUpperCase()} PREMIUM* 」💎─╮
│
│ 📌 Status: ${status}
│
│ ✨ *Keuntungan:*
${perks}
│
│ 🏷️ *Paket:*
${plans}
│
│ 💳 *Pembayaran:*
│ ${c.payment}
│ 📞 *Kontak:* ${c.contact}
│
│ 🎟️ Punya kode? *${p}redeem KODE*
│ 🎁 Gratis tiap hari: *${p}daily*
│ 🔁 Tukar gold jadi limit: *${p}tukarlimit*
│
╰────────────────────✦╯`,
    )
  },
}
