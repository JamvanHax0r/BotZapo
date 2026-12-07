/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * postch.js — Auto Post Media / Teks ke WhatsApp Channel
 */
import { spawn } from 'node:child_process'
import { downloadMediaMessage, resolveMediaPayload } from 'zapo-js'

const CHANNEL_JID = '120363401132948030@newsletter'

function getEvent(ctx) {
  return ctx.message ?? ctx.event ?? ctx.raw ?? ctx.msg ?? null
}

function getContextInfo(message) {
  if (!message || typeof message !== 'object') return null
  for (const key of Object.keys(message)) {
    const node = message[key]
    if (node && typeof node === 'object' && node.contextInfo) return node.contextInfo
  }
  return null
}

function getCaption(msg) {
  if (!msg) return ''
  return msg.conversation || 
         msg.extendedTextMessage?.text || 
         msg.imageMessage?.caption || 
         msg.videoMessage?.caption || 
         msg.documentMessage?.caption || ''
}

async function streamToBuffer(stream) {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks)
}

const toOpus = (buffer) => {
  return new Promise((resolve, reject) => {
    const bufs = []
    const ffmpeg = spawn('ffmpeg', [
      '-i', 'pipe:0',
      '-c:a', 'libopus',
      '-b:a', '128k',
      '-vbr', 'on',
      '-f', 'ogg',
      'pipe:1'
    ])
    ffmpeg.stdout.on('data', chunk => bufs.push(chunk))
    ffmpeg.on('error', err => reject(err))
    ffmpeg.on('close', code => {
      if (code !== 0) reject(new Error('FFmpeg error code: ' + code))
      else resolve(Buffer.concat(bufs))
    })
    ffmpeg.stdin.write(buffer)
    ffmpeg.stdin.end()
  })
}

const extractFrame = (buffer) => {
  return new Promise((resolve, reject) => {
    const bufs = []
    const ffmpeg = spawn('ffmpeg', [
      '-i', 'pipe:0',
      '-ss', '00:00:00.700',
      '-frames:v', '1',
      '-f', 'image2',
      '-c:v', 'mjpeg',
      'pipe:1'
    ], { stdio: ['pipe', 'pipe', 'ignore'] })
    
    ffmpeg.stdout.on('data', chunk => bufs.push(chunk))
    ffmpeg.on('error', err => reject(err))
    ffmpeg.on('close', code => {
      if (code === 0 && bufs.length > 0) resolve(Buffer.concat(bufs))
      else reject(new Error('Gagal ekstrak frame'))
    })
    ffmpeg.stdin.write(buffer)
    ffmpeg.stdin.end()
  })
}

async function buildVideoThumbnail(videoBuf, fallbackThumb) {
  try {
    let rawFrame = await extractFrame(videoBuf).catch(() => null)
    if (!rawFrame) {
      const ffmpegFallback = await new Promise((resolve) => {
        const bufs = []
        const ff = spawn('ffmpeg', [
          '-i', 'pipe:0',
          '-frames:v', '1',
          '-f', 'image2',
          '-c:v', 'mjpeg',
          'pipe:1'
        ], { stdio: ['pipe', 'pipe', 'ignore'] })
        ff.stdout.on('data', c => bufs.push(c))
        ff.on('close', () => resolve(bufs.length ? Buffer.concat(bufs) : null))
        ff.on('error', () => resolve(null))
        ff.stdin.write(videoBuf)
        ff.stdin.end()
      })
      rawFrame = ffmpegFallback
    }
    if (!rawFrame && fallbackThumb) {
      return Buffer.isBuffer(fallbackThumb) ? fallbackThumb : Buffer.from(fallbackThumb, 'base64')
    }
    if (!rawFrame) return null

    const sharp = (await import('sharp')).default
    return await sharp(rawFrame)
      .resize(72)
      .jpeg({ quality: 60 })
      .toBuffer()
  } catch (e) {
    return null
  }
}

export default {
  name: 'postch',
  aliases: ['sendch', 'upch'],
  tags: 'owner',
  owner: true,
  description: 'Posting pesan atau media (audio/video/gambar) ke Channel WA',

  async run(ctx) {
    const text = (ctx.text || '').trim()
    
    const event = getEvent(ctx)
    const rawMessage = event?.message ?? event
    const ctxInfo = getContextInfo(rawMessage)
    const quoted = ctxInfo?.quotedMessage

    if (!quoted && !text) {
      return ctx.reply('⚠️ Reply pesan/media yang mau dikirim ke channel, atau ketik teksnya langsung setelah command.')
    }

    await ctx.react('⏳')

    try {
      let content

      if (quoted) {
        const payload = resolveMediaPayload(quoted)
        const quotedCaption = getCaption(quoted)

        if (payload) {
          let media = await streamToBuffer(await downloadMediaMessage(quoted))
          const isAudio = payload.mediaType === 'audio' || payload.mediaType === 'document'
          const type = isAudio ? 'audio' : payload.mediaType === 'video' ? 'video' : 'image'
          
          let finalCaption = text || quotedCaption
          
          if (!finalCaption && type !== 'audio') {
            const lbl = type === 'video' ? 'Video' : 'Gambar'
            finalCaption = `Satu ${lbl} mendarat dengan mulus di channel ini! 🚀\n\n> _*✨ Powered by FionyVerse*_`
          }

          if (type === 'audio') {
            try {
              media = await toOpus(media)
            } catch (err) {}
            content = {
              type: 'audio',
              media,
              mimetype: 'audio/ogg; codecs=opus',
              ptt: true
            }
          } else if (type === 'video') {
            const origVid = quoted.videoMessage || {}
            const jpegThumbnail = await buildVideoThumbnail(media, origVid.jpegThumbnail)
            const mimetype = payload.mimetype || 'video/mp4'
            const uploaded = await ctx.client.message.upload(media, { type: 'video', mimetype })

            content = {
              videoMessage: {
                ...uploaded,
                mimetype,
                caption: finalCaption,
                width: origVid.width || 720,
                height: origVid.height || 1280,
                seconds: origVid.seconds || 15,
                ...(jpegThumbnail ? { jpegThumbnail } : {})
              }
            }
          } else {
            const sharp = (await import('sharp')).default
            const jpegBytes = await sharp(media).jpeg({ quality: 90 }).toBuffer()
            const metadata = await sharp(jpegBytes).metadata()
            const jpegThumbnail = await sharp(jpegBytes).resize(64).jpeg({ quality: 50 }).toBuffer()
            const uploaded = await ctx.client.message.upload(jpegBytes, { type: 'image', mimetype: 'image/jpeg' })

            content = {
              imageMessage: {
                ...uploaded,
                mimetype: 'image/jpeg',
                caption: finalCaption,
                width: metadata.width,
                height: metadata.height,
                jpegThumbnail
              }
            }
          }
        } else {
          content = {
            extendedTextMessage: {
              text: text ? `${text}\n\n${quotedCaption}` : quotedCaption
            }
          }
        }
      } else {
        content = {
          extendedTextMessage: {
            text
          }
        }
      }

      await ctx.client.message.send(CHANNEL_JID, content)
      await ctx.react('✅')
      return ctx.reply('✅ Berhasil diposting ke Channel!')
    } catch (e) {
      await ctx.react('❎')
      return ctx.reply('❌ Gagal kirim ke channel: ' + String(e.message || e).slice(0, 200))
    }
  }
}