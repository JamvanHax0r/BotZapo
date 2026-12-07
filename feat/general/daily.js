/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * daily.js — Klaim hadiah harian: gold, XP karakter RPG, dan limit bonus (+ streak)
 */
import config from '../../config.js'
import { getDaily, setDaily, addReward, addBonusLimit } from '../../core/database.js'
import { gainXp } from '../../core/rpg.js'
import { limitWindow, nextLimitReset, resetLabel, formatDuration } from '../../core/access.js'

export default {
  name: 'daily',
  aliases: ['harian', 'absen'],
  tags: 'general',
  description: 'Klaim hadiah harian (gold, XP, limit bonus) + streak',

  async run(ctx) {
    const cfg = config.daily
    const window = limitWindow() // reset barengan limit harian (09.00 WIB)
    const d = getDaily(ctx.sender)

    if (d.window === window) {
      return ctx.reply(
        `⏳ Kamu sudah klaim daily hari ini.\n\n` +
          `🔥 Streak: *${d.streak} hari*\n` +
          `🔄 Klaim lagi jam *${resetLabel()}* (${formatDuration(nextLimitReset() - Date.now())} lagi).`,
      )
    }

    // Berturut-turut kalau terakhir klaim = window kemarin; selain itu mulai lagi dari 1
    const streak = d.window === window - 1 ? d.streak + 1 : 1
    const day = Math.min(streak, cfg.streakMax)
    const factor = 1 + ((day - 1) * cfg.streakBonusPct) / 100
    const mult = ctx.isPremium ? cfg.premiumMultiplier : 1

    const gold = Math.round(cfg.gold * factor * mult)
    const xp = Math.round(cfg.xp * factor * mult)
    const limit = Math.round(cfg.limit * mult)

    // Semua sinkron (tanpa await) antara cek dan simpan → mustahil klaim ganda
    setDaily(ctx.sender, window, streak)
    const wallet = addReward(ctx.sender, { gold })
    const bonus = limit ? addBonusLimit(ctx.sender, limit) : 0
    const { char, leveledUp } = xp ? gainXp(ctx.sender, xp) : { char: null, leveledUp: false }

    const streakBonus = Math.round((factor - 1) * 100)
    const lines = [
      `│ 🔥 Streak: *${streak} hari*${streakBonus ? ` (bonus +${streakBonus}%)` : ''}`,
      ...(ctx.isPremium && mult > 1 ? [`│ 💎 Premium: hadiah x${mult}`] : []),
      `│`,
      `│ 💰 +${gold} Gold  (saldo: ${wallet.gold})`,
      char
        ? `│ ⭐ +${xp} XP  (Lv.${char.level})`
        : `│ ⭐ XP dilewati — belum punya karakter RPG`,
      ...(leveledUp ? [`│ 🎉 *LEVEL UP!* Sekarang Lv.${char.level}`] : []),
      ...(limit ? [`│ 🎫 +${limit} Limit bonus  (total bonus: ${bonus})`] : []),
      `│`,
      `│ 🔄 Klaim lagi jam ${resetLabel()}`,
      `│ 💡 Jangan bolos biar streak naik!`,
    ]

    await ctx.reply(`╭─🎁「 *DAILY REWARD* 」🎁─╮\n│\n${lines.join('\n')}\n│\n╰────────────────────✦╯`)
  },
}
