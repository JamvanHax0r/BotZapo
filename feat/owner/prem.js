/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * prem.js — Kelola user premium: addprem / delprem / listprem (khusus owner)
 */
import { normalizeNumber } from '../../core/staff.js'
import { addPremium, delPremium, listPremium, PREMIUM_PERMANENT } from '../../core/database.js'
import { formatDuration, parseDuration } from '../../core/access.js'

// Teks "@628xxx" / "@12345" + mentionedJid = tag biru (WA menampilkan nama kontaknya)
const tagOf = (jid) => `@${jid.split('@')[0].split(':')[0]}`

const sendMention = (ctx, text, jids) =>
  ctx.client.message.send(ctx.chat, { extendedTextMessage: { text, contextInfo: { mentionedJid: jids } } })

function resolveTarget(ctx) {
  const mention = ctx.mentioned?.[0]
  if (mention) return { jid: mention }
  const n = normalizeNumber(ctx.args[0])
  if (n.length < 8) return null
  return { jid: `${n}@s.whatsapp.net` }
}

const fmtDate = (ms) =>
  ms >= PREMIUM_PERMANENT
    ? 'permanen'
    : new Date(ms).toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', dateStyle: 'medium', timeStyle: 'short' }) + ' WIB'

export default {
  name: 'addprem',
  aliases: ['delprem', 'listprem'],
  tags: 'owner',
  owner: true,
  description: 'Tambah/hapus/lihat user premium',

  async run(ctx) {
    const p = `${ctx.prefix}${ctx.command}`

    if (ctx.command === 'listprem') {
      const rows = listPremium()
      if (!rows.length) return ctx.reply('💎 Belum ada user premium aktif.')
      const lines = rows.map((u, i) => `${i + 1}. ${tagOf(u.jid)}\n    ⏳ ${fmtDate(u.premium_until)}`)
      return sendMention(ctx, `💎 *USER PREMIUM (${rows.length})*\n\n${lines.join('\n')}`, rows.map((u) => u.jid))
    }

    const target = resolveTarget(ctx)
    if (!target) {
      return ctx.reply(
        ctx.command === 'addprem'
          ? `Format:\n• ${p} 628123456789 30d\n• ${p} @tag 30d\n\nDurasi: *h* jam, *d* hari, *w* minggu, *b* bulan (30 hari), atau *perm* (permanen).`
          : `Format:\n• ${p} 628123456789\n• ${p} @tag`,
      )
    }

    if (ctx.command === 'delprem') {
      const tag = tagOf(target.jid)
      return sendMention(
        ctx,
        delPremium(target.jid)
          ? `✅ Premium ${tag} dicabut.`
          : `⚠️ ${tag} gak punya premium aktif.\n_Kalau premium-nya dulu ditambah lewat tag, cabut juga pakai tag._`,
        [target.jid],
      )
    }

    // addprem — durasi = argumen terakhir
    const duration = ctx.args.length >= 2 ? parseDuration(ctx.args.at(-1)) : undefined
    if (duration === undefined) {
      return ctx.reply(`⚠️ Durasi gak valid.\nContoh: ${p} 628123456789 30d\n\n*h* jam, *d* hari, *w* minggu, *b* bulan (30 hari), *perm* permanen.`)
    }

    const until = addPremium(target.jid, duration)
    const left = until >= PREMIUM_PERMANENT ? 'permanen' : formatDuration(until - Date.now())
    await sendMention(ctx, `💎 ${tagOf(target.jid)} sekarang *PREMIUM*\n⏳ Sampai: ${fmtDate(until)}\n🕒 Sisa: ${left}`, [target.jid])
  },
}
