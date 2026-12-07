/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * grant.js — Kasih hadiah ke pemenang game (aktif).
 *
 * Gold & gems → dompet (users.sqlite). XP → karakter RPG lewat gainXp (sesuai konvensi quest).
 * Preset hadiah ada di schema.js → REWARD_PRESETS.
 */
import { logger } from '../../core/logger.js'
import { addReward } from '../../core/database.js'
import { gainXp } from '../../core/rpg.js'
import { REWARD_PRESETS } from './schema.js'

/**
 * @param {object} client
 * @param {string} chat
 * @param {string} userJid
 * @param {string} gameType
 */
export async function grantReward(client, chat, userJid, gameType) {
  const reward = REWARD_PRESETS[gameType]
  if (!reward) return

  const wallet = addReward(userJid, { gold: reward.gold, gems: reward.gems })
  const { char, leveledUp } = reward.xp ? gainXp(userJid, reward.xp) : { char: null, leveledUp: false }

  const lines = [
    `🎁 @${userJid.split('@')[0]} dapat hadiah:`,
    ...(reward.gold ? [`💰 +${reward.gold} Gold (saldo: ${wallet.gold})`] : []),
    ...(reward.xp ? [char ? `⭐ +${reward.xp} XP (Lv.${char.level})` : `⭐ XP dilewati — belum punya karakter RPG`] : []),
    ...(reward.gems ? [`💎 +${reward.gems} Gems`] : []),
    ...(leveledUp ? [`🎉 *LEVEL UP!* Sekarang Lv.${char.level}`] : []),
  ]

  logger.info(`💰 Reward ${gameType} → ${userJid}: +${reward.gold}G +${reward.xp}XP +${reward.gems}💎`)
  await client.message.send(chat, {
    extendedTextMessage: { text: lines.join('\n'), contextInfo: { mentionedJid: [userJid] } },
  })
}
