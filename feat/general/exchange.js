/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * exchange.js — Tukar gold jadi limit bonus (.tukarlimit)
 *
 * Kurs di config.js → exchange.goldPerLimit (sengaja mahal biar ada perjuangan).
 */
import config from '../../config.js'
import { getBalance, spendGold, addBonusLimit } from '../../core/database.js'

const fmt = (n) => Number(n).toLocaleString('id-ID')

export default {
  name: 'tukarlimit',
  aliases: ['exchange', 'tukar'],
  tags: 'general',
  description: 'Tukar gold jadi limit bonus',

  async run(ctx) {
    const rate = config.exchange.goldPerLimit
    const p = `${ctx.prefix}${ctx.command}`
    const gold = getBalance(ctx.sender).gold
    const affordable = Math.floor(gold / rate)
    const arg = String(ctx.args[0] ?? '').toLowerCase()

    // Tanpa argumen → info kurs + saldo
    if (!arg) {
      return ctx.reply(
`╭─🔁「 *TUKAR GOLD → LIMIT* 」🔁─╮
│
│ 💱 Kurs: *${fmt(rate)} gold = 1 limit*
│ 💰 Gold kamu: *${fmt(gold)}*
│ 🎫 Bisa ditukar: *${fmt(affordable)} limit*
│
│ Cara pakai:
│ • ${p} 3      → tukar 3 limit
│ • ${p} max    → tukar sebanyak mungkin
│
│ 💡 Limit hasil tukar gak kedaluwarsa
│ dan gak ikut reset harian.
│ Gold dari: *${ctx.prefix}daily*, game, dan RPG.
│
╰────────────────────✦╯`,
      )
    }

    const amount = arg === 'max' || arg === 'all' ? affordable : Math.floor(Number(arg))
    if (!Number.isFinite(amount) || amount < 1) {
      return ctx.reply(
        affordable < 1 && (arg === 'max' || arg === 'all')
          ? `💰 Gold kamu *${fmt(gold)}*, belum cukup. Minimal *${fmt(rate)} gold* buat 1 limit.\nKumpulin dulu lewat ${ctx.prefix}daily, game, atau RPG.`
          : `⚠️ Jumlah gak valid. Contoh: *${p} 3* atau *${p} max*`,
      )
    }

    const cost = amount * rate
    // Potong gold + tambah limit tanpa await di tengah → atomik
    if (!spendGold(ctx.sender, cost)) {
      return ctx.reply(`💰 Gold gak cukup.\nButuh *${fmt(cost)}* gold buat ${amount} limit, kamu punya *${fmt(gold)}* (kurang ${fmt(cost - gold)}).`)
    }
    const bonus = addBonusLimit(ctx.sender, amount)

    await ctx.reply(
      `✅ *Penukaran berhasil!*\n\n` +
        `💸 -${fmt(cost)} gold\n` +
        `🎫 +${amount} limit bonus (total bonus: ${bonus})\n` +
        `💰 Sisa gold: ${fmt(gold - cost)}` +
        (ctx.isPremium ? `\n\n💎 Kamu lagi bebas limit; limit bonus ini kepake nanti kalau premium kamu habis.` : ''),
    )
  },
}
