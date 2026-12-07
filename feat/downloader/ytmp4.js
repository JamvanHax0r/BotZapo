/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * ytv.js — Download video YouTube pake yt-dlp, pilih kualitas lewat tombol.
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import { onRichReply } from '../../handlers/messageHandler.js'

const SESSIONS = (globalThis.JH_YTV_SESSIONS ??= new Map())
const YT_URL_REGEX = /https?:\/\/(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\/[^\s<>"']+/i
const PER_PAGE = 2

const QUALITY_TIERS = [
  { height: 1080, label: '1080p Full HD' },
  { height: 720, label: '720p HD' },
  { height: 480, label: '480p SD' },
  { height: 360, label: '360p' },
  { height: 240, label: '240p' }
]

const LINE = '━━━━━━━━━━━━━━━━━━━━'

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
    const p = spawn('yt-dlp', args)
    let out = ''
    let err = ''
    p.stdout.on('data', (d) => { out += d.toString() })
    p.stderr.on('data', (d) => { err += d.toString() })
    p.on('error', reject)
    p.on('close', (code) => {
      if (code !== 0) return reject(new Error(cleanError(err) || `yt-dlp exit ${code}`))
      resolve(out)
    })
  })
}

async function fetchInfo(url) {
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

function fmtDuration(sec) {
  if (!sec) return '-:--'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function detectAvailableTiers(formats) {
  const heights = new Set(
    (formats || [])
      .filter((f) => f.height)
      .map((f) => f.height)
  )
  if (!heights.size) return [{ height: null, label: 'Best (auto)' }]

  const maxHeight = Math.max(...heights)
  const available = QUALITY_TIERS.filter((t) => t.height <= maxHeight)
  return available.length ? available : [{ height: maxHeight, label: `${maxHeight}p` }]
}

export async function downloadYT(url, height, preferFallback = false) {
  fs.mkdirSync('tmp', { recursive: true })

  const formatSelector = height
    ? `bestvideo[height<=${height}][vcodec^=avc1][ext=mp4]+bestaudio[acodec^=mp4a][ext=m4a]/best[height<=${height}][vcodec^=avc1][ext=mp4]/bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/best[height<=${height}]/best`
    : 'bestvideo[vcodec^=avc1][ext=mp4]+bestaudio[acodec^=mp4a][ext=m4a]/best[vcodec^=avc1][ext=mp4]/best[ext=mp4]/best'

  const order = preferFallback ? [true, false] : [false, true]
  let lastErr

  for (const useFallback of order) {
    try {
      const out = await runYtDlp([
        ...buildBaseArgs(useFallback),
        '-f', formatSelector,
        '--merge-output-format', 'mp4',
        '--restrict-filenames',
        '--print', 'after_move:filename',
        '-o', 'tmp/%(id)s_%(epoch)s.%(ext)s',
        url
      ])
      const file = out.trim().split('\n').filter(Boolean).pop()
      if (!file || !fs.existsSync(file)) {
        throw new Error('Downloaded video file not found')
      }
      return file
    } catch (e) {
      lastErr = e
    }
  }

  throw lastErr || new Error('Download video gagal')
}

async function sendVideo(ctx, filePath, title = '') {
  const { size } = fs.statSync(filePath)
  const sizeMB = size / 1024 / 1024
  const cleanTitle = title ? title.replace(/[\\/:*?"<>|]/g, '').trim() : ''
  const fileName = cleanTitle ? `${cleanTitle}.mp4` : filePath.split('/').pop()
  const buffer = fs.readFileSync(filePath)

  if (sizeMB > 100) {
    await ctx.client.message.send(ctx.chat, {
      type: 'document',
      media: buffer,
      mimetype: 'video/mp4',
      fileName
    })
  } else {
    await ctx.client.message.send(ctx.chat, {
      type: 'video',
      media: buffer,
      mimetype: 'video/mp4'
    })
  }
}

async function downloadAndSend(ctx, idx) {
  const sess = SESSIONS.get(ctx.sender)
  if (!sess) return ctx.reply('Sesi habis. Ketik *.ytv <url>* lagi.')
  const tier = sess.tiers[idx]
  if (!tier) return ctx.reply('Pilihan gak valid.')

  await ctx.react('⏳').catch(() => {})
  let filePath
  try {
    filePath = await downloadYT(sess.url, tier.height, sess.useFallback)
    await sendVideo(ctx, filePath, sess.title)
    await ctx.react('✅').catch(() => {})
  } catch (e) {
    await ctx.react('❎').catch(() => {})
    ctx.reply('*Maaf Error:* ' + (e.message || e))
  } finally {
    if (filePath && fs.existsSync(filePath)) fs.unlinkSync(filePath)
  }
}

async function sendPage(ctx, page) {
  const sess = SESSIONS.get(ctx.sender)
  if (!sess) return ctx.reply('Sesi habis. Ketik *.ytv <url>* lagi.')

  const { tiers, title, duration } = sess
  const totalPages = Math.ceil(tiers.length / PER_PAGE)
  page = Math.max(0, Math.min(page, totalPages - 1))

  const start = page * PER_PAGE
  const items = tiers.slice(start, start + PER_PAGE)

  let text = '✦ ──『 🎬 YT VIDEO 』── ⚝\n\n'
  text += `🎞 Judul : *${title}*\n`
  text += `⏱ Durasi : ${fmtDuration(duration)}\n`
  text += `📄 Page  : ${page + 1}/${totalPages}\n\n`
  text += LINE + '\n'

  items.forEach((t, i) => {
    text += `\n${start + i + 1} ─ ${t.label}`
  })

  text += '\n\n' + LINE + '\n\n'
  text += 'Tap tombol angka buat\nlangsung download kualitasnya 🎬'

  const buttons = items.map((t, i) => ({
    name: 'quick_reply',
    buttonParamsJson: JSON.stringify({
      display_text: String(start + i + 1),
      id: `ytv:${ctx.sender}:pick:${start + i}`
    })
  }))

  if (page > 0) {
    buttons.push({
      name: 'quick_reply',
      buttonParamsJson: JSON.stringify({
        display_text: '◀ Prev',
        id: `ytv:${ctx.sender}:prev:${page - 1}`
      })
    })
  }
  if (page < totalPages - 1) {
    buttons.push({
      name: 'quick_reply',
      buttonParamsJson: JSON.stringify({
        display_text: 'Next ▶',
        id: `ytv:${ctx.sender}:next:${page + 1}`
      })
    })
  }

  items.forEach((t, i) => {
    onRichReply(`ytv:${ctx.sender}:pick:${start + i}`, async (c2) => {
      await downloadAndSend(c2, start + i)
    })
  })
  if (page > 0) {
    onRichReply(`ytv:${ctx.sender}:prev:${page - 1}`, async (c2) => {
      await sendPage(c2, page - 1)
    })
  }
  if (page < totalPages - 1) {
    onRichReply(`ytv:${ctx.sender}:next:${page + 1}`, async (c2) => {
      await sendPage(c2, page + 1)
    })
  }

  await ctx.client.message.send(ctx.chat, {
    interactiveMessage: {
      body: { text },
      footer: { text: '🎬 FionyVerse • YouTube Downloader' },
      nativeFlowMessage: { buttons, messageVersion: 1 }
    }
  })
}

export default {
  name: 'ytv',
  aliases: ['ytmp4'],
  tags: 'downloader',
  limit: 5,
  description: 'Download video YouTube, pilih kualitas lewat tombol',

  async run(ctx) {
    const url = extractUrl(ctx)
    if (!url) {
      return ctx.reply('*Contoh Pakai :*\n.ytv https://youtube.com/watch?v=xxxx')
    }

    await ctx.react('⏳').catch(() => {})
    try {
      const { info, useFallback } = await fetchInfo(url)
      const tiers = detectAvailableTiers(info.formats)

      SESSIONS.set(ctx.sender, {
        url,
        title: info.title || 'Tanpa judul',
        duration: info.duration,
        tiers,
        useFallback
      })

      await sendPage(ctx, 0)
      await ctx.react('✅').catch(() => {})
    } catch (e) {
      await ctx.react('❎').catch(() => {})
      ctx.reply('*Maaf Error:* ' + (e.message || e))
    }
  }
}