/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * tiktok.js — TikTok Downloader Feature
 */
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import axios from 'axios'
import { JHTTDL } from '../../scraper/TIKTOK.js'
import { sendCarousel } from '../../lib/carousel.js'
import { onRichReply } from '../../handlers/messageHandler.js'

const TIKTOK_URL_REGEX = /https?:\/\/(?:(?:www|vt|vm|m)\.)?tiktok\.com\/[^\s<>"']+/i
const SLIDESHOW_CACHE = new Map()
const CACHE_TTL = 10 * 60 * 1000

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
  const text = String(ctx.text || '')
  const match = text.match(TIKTOK_URL_REGEX)
  if (match) return match[0].replace(/[),.!?]+$/, '')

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

  const quotedMatch = quotedText.match(TIKTOK_URL_REGEX)
  if (quotedMatch) return quotedMatch[0].replace(/[),.!?]+$/, '')

  return null
}

function detectMediaType(buffer, contentType, expectedType) {
  const type = String(contentType || '').toLowerCase()

  if (buffer.length >= 12 && buffer.toString('ascii', 4, 8) === 'ftyp') {
    return {
      type: expectedType === 'audio' ? 'audio' : 'video',
      mimetype: expectedType === 'audio' ? 'audio/mp4' : 'video/mp4'
    }
  }

  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { type: 'image', mimetype: 'image/jpeg' }
  }

  if (buffer.length >= 8 && buffer.toString('hex', 0, 8) === '89504e470d0a1a0a') {
    return { type: 'image', mimetype: 'image/png' }
  }

  if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') {
    return { type: 'image', mimetype: 'image/webp' }
  }

  if (
    (buffer.length >= 3 && buffer.toString('ascii', 0, 3) === 'ID3') ||
    (buffer.length >= 2 && buffer[0] === 0xff && (buffer[1] & 0xe0) === 0xe0)
  ) {
    return { type: 'audio', mimetype: 'audio/mpeg' }
  }

  if (buffer.length >= 4 && buffer.toString('ascii', 0, 4) === 'OggS') {
    return { type: 'audio', mimetype: 'audio/ogg' }
  }

  if (type.startsWith('video/')) return { type: expectedType || 'video', mimetype: type }
  if (type.startsWith('image/')) return { type: 'image', mimetype: type }
  if (type.startsWith('audio/')) return { type: 'audio', mimetype: type }

  return null
}

async function downloadMedia(url, expectedType, customHeaders = null) {
  if (typeof url !== 'string' || !/^https?:\/\//i.test(url)) {
    throw new Error('URL media tidak valid')
  }

  const headers = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    Accept: '*/*',
    Referer: 'https://www.tiktok.com/',
    ...(customHeaders || {})
  }
  delete headers.Range
  delete headers.range

  const response = await axios.get(url, {
    responseType: 'arraybuffer',
    timeout: 120000,
    maxRedirects: 5,
    headers,
    validateStatus: status => status >= 200 && status < 300
  })

  const buffer = Buffer.from(response.data || [])
  const contentType = String(response.headers?.['content-type'] || '')
    .split(';')[0]
    .trim()
    .toLowerCase()

  if (!buffer.length) throw new Error('File media kosong')

  if (contentType.includes('text/html') || contentType.includes('application/json')) {
    throw new Error(`URL mengembalikan ${contentType}, bukan file media`)
  }

  const mediaInfo = detectMediaType(buffer, contentType, expectedType)
  if (!mediaInfo) {
    throw new Error(`Format file tidak dikenali (content-type: ${contentType || 'tidak diketahui'})`)
  }

  if (expectedType === 'video' && mediaInfo.type !== 'video') {
    throw new Error(`URL tidak berisi video (terdeteksi ${mediaInfo.mimetype})`)
  }

  if (expectedType === 'image' && mediaInfo.type !== 'image') {
    throw new Error(`URL tidak berisi gambar (terdeteksi ${mediaInfo.mimetype})`)
  }

  return {
    buffer,
    mimetype: mediaInfo.mimetype,
    type: mediaInfo.type
  }
}

function runFFmpeg(args) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args)
    let err = ''
    p.stderr.on('data', d => { err += d })
    p.on('error', reject)
    p.on('close', code => {
      if (code !== 0) return reject(new Error(err.slice(-300) || `ffmpeg exit ${code}`))
      resolve()
    })
  })
}

async function renderSlideshowVideo(images, musicUrl, headers) {
  const workDir = await mkdtemp(join(tmpdir(), `tt-slide-${randomBytes(4).toString('hex')}-`))
  try {
    const listLines = []
    let count = 0

    for (let i = 0; i < images.length; i++) {
      const imgUrl = typeof images[i] === 'string' ? images[i] : (images[i]?.url || images[i]?.downloadUrl)
      if (!imgUrl) continue
      try {
        const img = await downloadMedia(imgUrl, 'image', headers)
        const ext = img.mimetype.includes('png') ? 'png' : (img.mimetype.includes('webp') ? 'webp' : 'jpg')
        const imgPath = join(workDir, `slide_${count}.${ext}`)
        await writeFile(imgPath, img.buffer)
        listLines.push(`file '${imgPath.replace(/'/g, "'\\''")}'`)
        listLines.push('duration 2.5')
        count++
      } catch {}
    }

    if (!count) throw new Error('Semua gambar slide gagal diunduh')
    listLines.push(listLines[listLines.length - 2])

    const listPath = join(workDir, 'list.txt')
    await writeFile(listPath, listLines.join('\n'))

    let audioPath = null
    if (musicUrl) {
      try {
        const aud = await downloadMedia(musicUrl, 'audio', headers)
        audioPath = join(workDir, 'audio.mp3')
        await writeFile(audioPath, aud.buffer)
      } catch {}
    }

    const outPath = join(workDir, 'out.mp4')
    const args = ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', listPath]
    if (audioPath) args.push('-i', audioPath)
    args.push(
      '-vf', 'scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:black,setsar=1,fps=24',
      '-c:v', 'libx264',
      '-preset', 'veryfast',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart'
    )
    if (audioPath) {
      args.push('-c:a', 'aac', '-b:a', '128k', '-shortest')
    }
    args.push(outPath)

    await runFFmpeg(args)
    return await readFile(outPath)
  } finally {
    rm(workDir, { recursive: true, force: true }).catch(() => {})
  }
}

function getErrorMessage(error) {
  const responseData = error?.response?.data
  let responseText = ''

  if (Buffer.isBuffer(responseData)) {
    responseText = responseData.toString('utf8').slice(0, 300)
  } else if (typeof responseData === 'string') {
    responseText = responseData.slice(0, 300)
  } else if (responseData && typeof responseData === 'object') {
    try {
      responseText = JSON.stringify(responseData).slice(0, 300)
    } catch {}
  }

  const status = error?.response?.status
  const message = String(error?.message || error || 'Unknown error')

  return [
    status ? `HTTP ${status}` : '',
    message,
    responseText
  ].filter(Boolean).join(' | ').slice(0, 250)
}

function formatCaption(data) {
  const authorObj = data.meta?.author || data.author || {}
  const authorName = authorObj.nickname || authorObj.name || 'Unknown'
  const authorUsername = authorObj.uniqueId || authorObj.username || 'Unknown'
  const desc = data.meta?.desc || data.title || '-'
  const stats = data.meta?.stats || data.stats || {}
  const plays = Number(stats.play ?? stats.playCount ?? 0)
  const likes = Number(stats.like ?? stats.diggCount ?? 0)
  const comments = Number(stats.comment ?? stats.commentCount ?? 0)
  const shares = Number(stats.share ?? stats.shareCount ?? 0)

  const lines = [
    '┌───「 🎵 *TIKTOK DOWNLOADER* 」───┐',
    '',
    `👤 *Author:* ${authorName} (@${authorUsername})`,
    `📝 *Caption:* ${desc}`,
    '',
    '📊 *Statistik:*',
    `▶️ Plays: ${plays.toLocaleString('id-ID')}`
  ]
  if (likes > 0) lines.push(`❤️ Likes: ${likes.toLocaleString('id-ID')}`)
  lines.push(
    `💬 Comments: ${comments.toLocaleString('id-ID')}`,
    `↗️ Shares: ${shares.toLocaleString('id-ID')}`,
    '',
    '└──────────────────────────────────────┘',
    '',
    '> ✨ _*Powered by FionyVerse*_'
  )

  return lines.join('\n')
}

onRichReply('rich:tt-slideshow', async ctx => {
  const entry = SLIDESHOW_CACHE.get(ctx.chat)

  if (!entry || Date.now() - entry.ts > CACHE_TTL) {
    SLIDESHOW_CACHE.delete(ctx.chat)
    return ctx.reply(
      '⚠️ Session slideshow udah kedaluwarsa (>10 menit).\nKirim ulang link TikTok-nya ya, Kak.'
    )
  }

  await ctx.react('⏳').catch(() => {})

  try {
    let videoBuffer = null
    let mimetype = 'video/mp4'

    if (entry.downloadUrl) {
      try {
        const media = await downloadMedia(entry.downloadUrl, 'video', entry.headers)
        videoBuffer = media.buffer
        mimetype = media.mimetype
      } catch {}
    }

    if (!videoBuffer) {
      if (!entry.images?.length) throw new Error('Link video & gambar slideshow tidak ditemukan')
      videoBuffer = await renderSlideshowVideo(entry.images, entry.musicUrl, entry.headers)
    }

    await ctx.client.message.send(ctx.chat, {
      type: 'video',
      media: videoBuffer,
      mimetype,
      caption: `${formatCaption(entry.data)}\n\n🎬 *Slideshow Version*`
    })

    SLIDESHOW_CACHE.delete(ctx.chat)
    await ctx.react('✅').catch(() => {})
  } catch (error) {
    await ctx.react('❎').catch(() => {})
    return ctx.reply(`❌ Gagal convert slideshow: ${getErrorMessage(error)}`)
  }
})

export default {
  name: 'tiktok',
  aliases: ['tt', 'ttdl', 'tiktokdl'],
  tags: 'downloader',
  limit: 3,
  description: 'Download Video atau Slideshow dari TikTok',

  async run(ctx) {
    const url = extractUrl(ctx)

    if (!url) {
      return ctx.reply(
        '🎵 *TIKTOK DOWNLOADER*\n\n' +
        'Kirim link TikTok atau reply pesan yang berisi link.\n\n' +
        '*Contoh:*\n' +
        '`.tt https://vt.tiktok.com/ZSbkp7fqg/`'
      )
    }

    await ctx.react('⏳').catch(() => {})

    let result
    try {
      const raw = await JHTTDL(url)
      result = typeof raw === 'string' ? JSON.parse(raw) : raw
    } catch (error) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply(`❌ Gagal scrape: ${getErrorMessage(error)}`)
    }

    if (!result?.status || !result?.data) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply(
        '❌ Gagal download: ' +
        (result?.error || 'Terjadi kesalahan saat memproses data.')
      )
    }

    const data = result.data
    const dlHeaders = data.headersDownload || null
    const caption = formatCaption(data)

    try {
      if (data.type === 'video') {
        const videoUrls = [
          data.videoBest,
          data.videoNoWm,
          data.videoWm,
          data.hdDownloadUrl,
          data.downloadUrl
        ].filter((value, index, array) => {
          return typeof value === 'string' && value && array.indexOf(value) === index
        })

        if (!videoUrls.length) {
          throw new Error('Link video tidak ditemukan')
        }

        let lastError
        for (const videoUrl of videoUrls) {
          try {
            const media = await downloadMedia(videoUrl, 'video', dlHeaders)

            await ctx.client.message.send(ctx.chat, {
              type: 'video',
              media: media.buffer,
              mimetype: media.mimetype,
              caption
            })

            await ctx.react('✅').catch(() => {})
            return
          } catch (error) {
            lastError = error
          }
        }

        throw lastError || new Error('Gagal mengunduh video')
      }

      if ((data.type === 'slideshow' || data.type === 'carousel') && Array.isArray(data.images) && data.images.length > 0) {
        const imageList = data.images
          .map(item => (typeof item === 'string' ? item : (item?.url || item?.downloadUrl)))
          .filter(Boolean)

        if (!imageList.length) {
          throw new Error('Link gambar tidak ditemukan')
        }

        if (imageList.length === 1) {
          const media = await downloadMedia(imageList[0], 'image', dlHeaders)

          await ctx.client.message.send(ctx.chat, {
            type: 'image',
            media: media.buffer,
            mimetype: media.mimetype,
            caption
          })
        } else {
          const cards = imageList.map((imageUrl, index) => ({
            imageUrl,
            body: `*Slide ${index + 1} dari ${imageList.length}*`,
            footer: '🎵 TikTok Slideshow',
            buttons: [
              {
                type: 'url',
                displayText: '🌐 Buka di TikTok',
                url: data.url || url
              },
              {
                type: 'reply',
                displayText: '🎬 Convert Slideshow',
                id: 'rich:tt-slideshow'
              }
            ]
          }))

          await sendCarousel(ctx, {
            text: caption,
            cards
          })

          SLIDESHOW_CACHE.set(ctx.chat, {
            downloadUrl: data.videoBest || data.videoNoWm || data.downloadUrl || null,
            images: imageList,
            musicUrl: data.music || data.audio_url || null,
            headers: dlHeaders,
            data,
            ts: Date.now()
          })
        }

        const audioUrl = data.music || data.audio_url
        if (audioUrl) {
          try {
            const audio = await downloadMedia(audioUrl, 'audio', dlHeaders)
            if (audio.type === 'audio' || audio.mimetype === 'video/mp4') {
              await ctx.client.message.send(ctx.chat, {
                type: 'audio',
                media: audio.buffer,
                mimetype: audio.mimetype
              })
            }
          } catch {}
        }

        await ctx.react('✅').catch(() => {})
        return
      }

      await ctx.react('❎').catch(() => {})
      return ctx.reply('⚠️ Format media tidak didukung atau konten kosong.')
    } catch (error) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply(`❌ Error mengirim media: ${getErrorMessage(error)}`)
    }
  }
}