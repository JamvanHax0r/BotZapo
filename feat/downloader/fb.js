/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * fb.js — Facebook Downloader
 */
import axios from 'axios'
import { JHFBDL } from '../../scraper/FB-DL.js'

const FB_URL_REGEX = /https?:\/\/(?:www\.|m\.|web\.|mbasic\.)?(?:facebook\.com|fb\.watch|fb\.com)\/[^\s]+/i
const MAX_VIDEO_BYTES = 80 * 1024 * 1024
const MAX_ALBUM_IMAGES = 10

function unwrapMessage(message) {
  let msg = message
  for (let i = 0; i < 4; i++) {
    if (!msg || typeof msg !== 'object') break
    if (msg.ephemeralMessage?.message) msg = msg.ephemeralMessage.message
    else if (msg.viewOnceMessage?.message) msg = msg.viewOnceMessage.message
    else if (msg.viewOnceMessageV2?.message) msg = msg.viewOnceMessageV2.message
    else break
  }
  return msg
}

function extractUrl(ctx) {
  const text = (ctx.text || '').trim()
  const match = text.match(FB_URL_REGEX)
  if (match) return match[0]

  const raw = unwrapMessage(ctx.message ?? ctx.event?.message)
  let quoted = null
  if (raw && typeof raw === 'object') {
    for (const key of Object.keys(raw)) {
      if (raw[key]?.contextInfo?.quotedMessage) {
        quoted = unwrapMessage(raw[key].contextInfo.quotedMessage)
        break
      }
    }
  }

  const quotedText =
    quoted?.conversation ||
    quoted?.extendedTextMessage?.text ||
    quoted?.imageMessage?.caption ||
    quoted?.videoMessage?.caption ||
    ''
  const quotedMatch = quotedText.match(FB_URL_REGEX)
  if (quotedMatch) return quotedMatch[0]

  return null
}

function formatDuration(sec) {
  const s = Number(sec)
  if (!Number.isFinite(s) || s <= 0) return ''
  const m = Math.floor(s / 60)
  const r = Math.floor(s % 60)
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

function formatBytes(bytes) {
  if (!bytes) return ''
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  return `${(bytes / 1024).toFixed(0)} KB`
}

function formatNumber(n) {
  const num = Number(n)
  if (!Number.isFinite(num) || num <= 0) return ''
  return num.toLocaleString('id-ID')
}

function detectImageMime(buffer) {
  if (buffer.length >= 8 && buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) return 'image/png'
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'image/jpeg'
  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  return 'image/jpeg'
}

function formatCaption(data, extra = {}) {
  const lines = []
  if (data.author) lines.push(`- *Author:* _${data.author}_`)
  if (extra.quality) {
    const size = extra.bytes ? ` (${formatBytes(extra.bytes)})` : ''
    lines.push(`- *Quality:* _${String(extra.quality).toUpperCase()}${size}_`)
  }
  if (extra.totalImages && extra.totalImages > 1) {
    lines.push(`- *Media:* _Album (${extra.totalImages} foto)_`)
  }
  const dur = formatDuration(data.duration_seconds)
  if (dur) lines.push(`- *Duration:* _${dur}_`)

  const stats = []
  if (data.views) stats.push(`👁️ ${formatNumber(data.views)}`)
  if (data.reactions) stats.push(`❤️ ${formatNumber(data.reactions)}`)
  if (data.comments) stats.push(`💬 ${formatNumber(data.comments)}`)
  if (stats.length) lines.push(`- *Stats:* _${stats.join(' • ')}_`)

  const textBody = (data.caption || data.title || '').trim()
  if (textBody) {
    const clean = textBody.length > 220 ? textBody.slice(0, 220) + '...' : textBody
    lines.push(`- *Caption:* _${clean}_`)
  }

  lines.push(`- *Link:* _${data.canonical_url || data.source_url}_`)

  const footer =
    data.type === 'video'
      ? '🎬 *Video Facebook siap didownload.*'
      : data.type === 'album'
        ? '🖼️ *Album Facebook siap didownload.*'
        : '🖼️ *Foto Facebook siap didownload.*'

  return [
    '┌───「 📘 *FACEBOOK DOWNLOADER* 」───┐',
    '',
    ...lines,
    '',
    '└──────────────────────────────────────┘',
    '',
    footer,
    '',
    '> ✨ _*Powered by FionyVerse*_'
  ].join('\n')
}

async function downloadBuffer(url) {
  const res = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxRedirects: 5,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Referer': 'https://www.facebook.com/'
    }
  })
  const buf = Buffer.from(res.data)
  if (!buf.length) throw new Error('Empty buffer dari URL media')
  return buf
}

export default {
  name: 'fb',
  aliases: ['facebook', 'fbdl'],
  tags: 'downloader',
  limit: true,
  description: 'Download video, reels, foto, dan album Facebook',

  async run(ctx) {
    const url = extractUrl(ctx)

    if (!url) {
      return ctx.reply(
        '📘 *FACEBOOK DOWNLOADER*\n\n' +
        'Kirim link Facebook atau reply pesan yang berisi link.\n\n' +
        '*Contoh:*\n' +
        '`.fb https://www.facebook.com/share/r/14oEQHEA7pF/`'
      )
    }

    await ctx.react('⏳').catch(() => {})

    let result
    try {
      const raw = await JHFBDL(url)
      result = typeof raw === 'string' ? JSON.parse(raw) : raw
    } catch (e) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Gagal scrape: ' + String(e.message || e).slice(0, 200))
    }

    if (!result?.status || !result?.data) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Gagal download: ' + (result?.error || 'Media tidak ditemukan'))
    }

    const data = result.data

    if (data.type === 'video' && Array.isArray(data.videos) && data.videos.length) {
      let lastErr = null
      for (const item of data.videos) {
        if (!item?.url) continue
        try {
          const videoBuffer = await downloadBuffer(item.url)
          if (videoBuffer.length > MAX_VIDEO_BYTES && data.videos.length > 1) {
            lastErr = new Error(`Ukuran ${item.quality} terlalu besar (${formatBytes(videoBuffer.length)})`)
            continue
          }

          await ctx.client.message.send(ctx.chat, {
            type: 'video',
            media: videoBuffer,
            mimetype: 'video/mp4',
            caption: formatCaption(data, { quality: item.quality, bytes: videoBuffer.length })
          })

          await ctx.react('✅').catch(() => {})
          return
        } catch (e) {
          lastErr = e
        }
      }

      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Gagal kirim video: ' + String(lastErr?.message || 'Semua kualitas gagal diunduh').slice(0, 250))
    }

    if (Array.isArray(data.images) && data.images.length) {
      const list = data.images.slice(0, MAX_ALBUM_IMAGES)
      let sent = 0

      for (let i = 0; i < list.length; i++) {
        try {
          const imgBuf = await downloadBuffer(list[i])
          await ctx.client.message.send(ctx.chat, {
            type: 'image',
            media: imgBuf,
            mimetype: detectImageMime(imgBuf),
            caption: i === 0 ? formatCaption(data, { totalImages: list.length }) : ''
          })
          sent++
          if (i < list.length - 1) {
            await new Promise((r) => setTimeout(r, 400))
          }
        } catch {}
      }

      if (sent > 0) {
        await ctx.react('✅').catch(() => {})
        return
      }
    }

    await ctx.react('❎').catch(() => {})
    return ctx.reply('❌ Media tidak berhasil diunduh atau dikirim.')
  }
}