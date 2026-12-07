/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * ssweb.js — Screenshot Website
 */
import { JHPikwy } from '../../scraper/SSWEB.js'

export default {
  name: 'ssweb',
  aliases: ['ss', 'screenshot'],
  tags: 'tools',
  limit: true, 
  description: 'Mengambil screenshot dari halaman website',

  async run(ctx) {
    try {
      const text = (ctx.text || '').trim()
      const matchUrl = text.match(/https?:\/\/[^\s]+/i)
      
      if (!matchUrl) {
        return ctx.reply('⚠️ Masukkan link website yang mau di-screenshot.\nContoh: `.ssweb https://google.com`')
      }

      const targetUrl = matchUrl[0]

      await ctx.react('⏳').catch(() => {})

      const res = await JHPikwy(targetUrl)

      if (!res.status || !res.data) {
        await ctx.react('❎').catch(() => {})
        return ctx.reply('❌ Gagal mengambil screenshot: ' + (res.error || 'Unknown error'))
      }

      const imgData = res.data.media.find(m => m.type === 'image')
      
      if (!imgData || !imgData.url) {
        await ctx.react('❎').catch(() => {})
        return ctx.reply('❌ Gagal mendapatkan link gambar dari API Pikwy.')
      }

      const fetchImg = await fetch(imgData.url)
      if (!fetchImg.ok) {
         await ctx.react('❎').catch(() => {})
         return ctx.reply(`❌ Gagal mengunduh gambar hasil screenshot (HTTP ${fetchImg.status})`)
      }
      const buffer = Buffer.from(await fetchImg.arrayBuffer())

      const caption = `📸 *SS Web*\n🌐 *Domain:* ${res.data.author}\n🔗 *Tujuan:* ${res.data.title}\n\n> _✨ Powered by FionyVerse_`

      await ctx.client.message.send(ctx.chat, {
        type: 'image',
        media: buffer,
        mimetype: 'image/jpeg',
        caption: caption
      }, { quoted: ctx.message ?? ctx.event ?? ctx.raw })

      await ctx.react('✅').catch(() => {})
      
    } catch (e) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Terjadi kesalahan runtime:\n\n' + String(e.stack || e).slice(0, 800))
    }
  }
}