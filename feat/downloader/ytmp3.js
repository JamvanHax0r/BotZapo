/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * yta.js — Download audio (mp3) dari YouTube.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'

const YT_URL_REGEX = /https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"']+/i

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
  const text = String(ctx.text || '').trim()
  const match = text.match(YT_URL_REGEX)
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
  const quotedMatch = quotedText.match(YT_URL_REGEX)
  if (quotedMatch) return quotedMatch[0].replace(/[),.!?]+$/, '')

  return null
}

function cleanError(stderr) {
  const lines = String(stderr || '').split('\n').map(l => l.trim()).filter(Boolean)
  const errLine = lines.reverse().find(l => l.startsWith('ERROR:'))
  return (errLine || lines[0] || 'Unknown yt-dlp error').slice(0, 300)
}

function buildBaseArgs(useFallback = false) {
  const args = [
    '--no-update',
    '--no-playlist',
    '--remote-components', 'ejs:github',
    '--js-runtimes', 'node'
  ]
  if (useFallback) {
    args.push('--extractor-args', 'youtube:player_client=android_vr,tv_embedded,web_safari')
  } else if (fs.existsSync('cookies.txt')) {
    args.push('--cookies', 'cookies.txt')
  }
  return args
}

function runYtDlp(args) {
  return new Promise((resolve, reject) => {
    const proc = spawn('yt-dlp', args)
    let out = ''
    let err = ''
    proc.stdout.on('data', (chunk) => { out += chunk.toString() })
    proc.stderr.on('data', (chunk) => { err += chunk.toString() })
    proc.on('error', reject)
    proc.on('close', (code) => {
      if (code !== 0) return reject(new Error(cleanError(err) || `yt-dlp exit ${code}`))
      resolve(out)
    })
  })
}

async function getInfo(url) {
  let lastErr
  for (const useFallback of [false, true]) {
    try {
      const out = await runYtDlp([...buildBaseArgs(useFallback), '--dump-json', url])
      const info = JSON.parse(out)
      return { info, useFallback }
    } catch (e) {
      lastErr = e
    }
  }
  throw lastErr || new Error('Gagal mengambil info video')
}

async function downloadAudio(url, preferFallback = false) {
  fs.mkdirSync('tmp', { recursive: true })
  const order = preferFallback ? [true, false] : [false, true]
  let lastErr

  for (const useFallback of order) {
    try {
      const out = await runYtDlp([
        ...buildBaseArgs(useFallback),
        '-f', 'bestaudio/best',
        '-x',
        '--audio-format', 'mp3',
        '--audio-quality', '0',
        '--restrict-filenames',
        '--print', 'after_move:filename',
        '-o', 'tmp/%(id)s_%(epoch)s.%(ext)s',
        url
      ])
      const printed = out.trim().split('\n').filter(Boolean).pop()
      if (!printed) throw new Error('Output filename kosong')
      const mp3File = printed.replace(/\.[^./\\]+$/, '.mp3')
      const targetFile = fs.existsSync(mp3File) ? mp3File : printed
      if (!fs.existsSync(targetFile)) throw new Error('File audio tidak ditemukan')
      return targetFile
    } catch (e) {
      lastErr = e
    }
  }

  throw lastErr || new Error('Download audio gagal')
}

export default {
  name: 'yta',
  aliases: ['ytmp3', 'ytaudio'],
  tags: 'downloader',
  limit: 5,
  description: 'Download audio (mp3) dari YouTube',

  async run(ctx) {
    const url = extractUrl(ctx)
    if (!url) {
      return ctx.reply('*Contoh Pakai :*\n.yta https://youtu.be/xxxx')
    }

    let filePath
    await ctx.react('⏳').catch(() => {})

    try {
      const { info, useFallback } = await getInfo(url)
      const title = (info.title || 'YouTube Audio').replace(/[\\/:*?"<>|]/g, '').trim()
      const views = info.view_count ? Number(info.view_count).toLocaleString('id-ID') : '-'
      const caption =
        `*${title}*\n\n` +
        `*Author:* ${info.uploader || info.channel || '-'}\n` +
        `*Views:* ${views}\n` +
        `*Duration:* ${info.duration_string || info.duration || '-'}\n` +
        `*Link:* ${url}\n\n` +
        '> Downloading audio...'

      if (info.thumbnail) {
        try {
          const thumbRes = await fetch(info.thumbnail, { signal: AbortSignal.timeout(15000) })
          if (thumbRes.ok) {
            const thumbBuf = Buffer.from(await thumbRes.arrayBuffer())
            await ctx.client.message.send(ctx.chat, {
              type: 'image',
              media: thumbBuf,
              mimetype: 'image/jpeg',
              caption
            })
          }
        } catch {}
      }

      filePath = await downloadAudio(url, useFallback)
      const stats = fs.statSync(filePath)
      const sizeMB = stats.size / 1024 / 1024
      const buffer = fs.readFileSync(filePath)

      if (sizeMB > 100) {
        await ctx.client.message.send(ctx.chat, {
          type: 'document',
          media: buffer,
          mimetype: 'audio/mpeg',
          fileName: `${title}.mp3`
        })
      } else {
        await ctx.client.message.send(ctx.chat, {
          type: 'audio',
          media: buffer,
          mimetype: 'audio/mpeg',
          fileName: `${title}.mp3`
        })
      }

      await ctx.react('✅').catch(() => {})
    } catch (err) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ ' + (err.message || String(err)))
    } finally {
      if (filePath && fs.existsSync(filePath)) {
        fs.unlinkSync(filePath)
      }
    }
  }
}