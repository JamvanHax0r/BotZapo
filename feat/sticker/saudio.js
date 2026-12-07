/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * saudio.js — Sticker Audio
 */
import { randomBytes } from 'node:crypto'
import { spawn } from 'node:child_process'
import { writeFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import * as Zapo from 'zapo-js'
import { downloadMediaMessage, resolveMediaPayload } from 'zapo-js'

const SESSION_TTL = 5 * 60 * 1000
const SESSION_CAP = 10
const MAX_STICKER_BYTES = 950 * 1024
const STICKER_PACK = 'Made with'
const STICKER_AUTHOR = 'Fiony Bot'
const MEM = (globalThis.JH_SAUDIO_MEM ??= new Map())

const VIDEO_PRESETS = [
  { fps: 12, q: 40, level: 1, size: 384, dur: 10 },
  { fps: 10, q: 25, level: 1, size: 320, dur: 10 },
  { fps: 8, q: 15, level: 0, size: 256, dur: 8 },
  { fps: 6, q: 10, level: 0, size: 224, dur: 6 }
]

const HELP =
  '🔊 *STICKER AUDIO*\n\n' +
  '*Mode Sekali Tembak:*\n' +
  '• Kirim/reply video bersuara + `.saudio` (langsung jadi)\n' +
  '• Reply audio + kirim gambar/stiker/video caption `.saudio`\n' +
  '• Reply gambar/stiker/video + kirim audio caption `.saudio`\n\n' +
  '*Mode 2 Langkah:*\n' +
  '1) Kirim/reply gambar/stiker/video + `.saudio`\n' +
  '2) Kirim/reply audio + `.saudio`\n\n' +
  '`.saudio reset` → batalin sesi tersimpan'

function getEvent(ctx) {
  return ctx.message ?? ctx.event ?? ctx.raw ?? ctx.msg ?? null
}

function unwrapMessage(message) {
  let msg = message
  for (let i = 0; i < 4; i++) {
    if (!msg || typeof msg !== 'object') break
    if (msg.ephemeralMessage?.message) msg = msg.ephemeralMessage.message
    else if (msg.viewOnceMessage?.message) msg = msg.viewOnceMessage.message
    else if (msg.viewOnceMessageV2?.message) msg = msg.viewOnceMessageV2.message
    else if (msg.viewOnceMessageV2Extension?.message) msg = msg.viewOnceMessageV2Extension.message
    else if (msg.documentWithCaptionMessage?.message) msg = msg.documentWithCaptionMessage.message
    else break
  }
  return msg
}

function getContextInfo(message) {
  const msg = unwrapMessage(message)
  if (!msg || typeof msg !== 'object') return null
  for (const key of Object.keys(msg)) {
    const node = msg[key]
    if (node && typeof node === 'object' && node.contextInfo) return node.contextInfo
  }
  return null
}

async function streamToBuffer(stream) {
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  return Buffer.concat(chunks)
}

async function extractMedia(message) {
  const msg = unwrapMessage(message)
  if (!msg) return null
  try {
    const payload = resolveMediaPayload(msg)
    if (!payload) return null
    const mime = String(payload.mimetype || '')
    const mType = String(payload.mediaType || '')
    const isAudio = mType === 'audio' || mime.startsWith('audio/') || Boolean(msg.audioMessage)
    const isVideo =
      mType === 'video' ||
      mType === 'gif' ||
      mType === 'ptv' ||
      mime.startsWith('video/') ||
      mime === 'image/gif' ||
      Boolean(msg.videoMessage || msg.ptvMessage)
    const isVisual =
      isVideo ||
      mType === 'image' ||
      mType === 'sticker' ||
      mime.startsWith('image/') ||
      Boolean(msg.imageMessage || msg.stickerMessage)
    if (!isAudio && !isVisual) return null
    const stream = await downloadMediaMessage(msg)
    const buf = await streamToBuffer(stream)
    if (!buf?.length) return null
    return { kind: isAudio ? 'audio' : 'visual', isVideo, buf, mime }
  } catch {
    return null
  }
}

function getSession(sender) {
  const s = MEM.get(sender)
  if (!s) return null
  if (Date.now() - s.ts > SESSION_TTL) {
    MEM.delete(sender)
    return null
  }
  return s
}

function setSession(sender, data) {
  if (MEM.size >= SESSION_CAP) {
    const oldest = MEM.keys().next().value
    MEM.delete(oldest)
  }
  data.ts = Date.now()
  MEM.set(sender, data)
}

function varint(n) {
  let v = BigInt(n)
  const out = []
  while (v > 127n) {
    out.push(Number((v & 127n) | 128n))
    v >>= 7n
  }
  out.push(Number(v))
  return Buffer.from(out)
}

function ld(field, body) {
  const buf = Buffer.isBuffer(body) ? body : Buffer.from(body)
  return Buffer.concat([varint((field << 3) | 2), varint(buf.length), buf])
}

function toBufStrict(val) {
  if (!val) return Buffer.alloc(0)
  if (Buffer.isBuffer(val)) return val
  if (val instanceof Uint8Array) return Buffer.from(val)
  return Buffer.from(String(val), 'base64')
}

function runFFmpeg(args, input = null) {
  return new Promise((resolve, reject) => {
    const p = spawn('ffmpeg', args)
    const out = []
    let err = ''
    p.stdout.on('data', d => out.push(d))
    p.stderr.on('data', d => { err += d })
    p.on('error', reject)
    p.on('close', code => {
      if (code !== 0) return reject(new Error(err.slice(-400) || `ffmpeg exit ${code}`))
      resolve(Buffer.concat(out))
    })
    p.stdin.on('error', () => {})
    if (input) p.stdin.end(input)
    else p.stdin.end()
  })
}

async function toOpus(input) {
  if (input.subarray(0, 4).toString('ascii') === 'OggS') {
    return { buf: input, mimetype: 'audio/ogg; codecs=opus' }
  }
  const buf = await runFFmpeg([
    '-v', 'error',
    '-threads', '0',
    '-i', 'pipe:0',
    '-vn',
    '-map_metadata', '-1',
    '-c:a', 'libopus',
    '-b:a', '64k',
    '-ar', '48000',
    '-ac', '1',
    '-f', 'ogg',
    'pipe:1'
  ], input)
  return { buf, mimetype: 'audio/ogg; codecs=opus' }
}

async function extractAudioFromVideo(videoBuf) {
  const tmpPath = join(tmpdir(), `saudio-aud-${randomBytes(6).toString('hex')}.mp4`)
  await writeFile(tmpPath, videoBuf)
  try {
    const buf = await runFFmpeg([
      '-v', 'error',
      '-threads', '0',
      '-i', tmpPath,
      '-map', '0:a:0',
      '-t', '30',
      '-vn',
      '-map_metadata', '-1',
      '-c:a', 'libopus',
      '-b:a', '64k',
      '-ar', '48000',
      '-ac', '1',
      '-f', 'ogg',
      'pipe:1'
    ])
    return buf.length > 64 ? buf : null
  } catch {
    return null
  } finally {
    unlink(tmpPath).catch(() => {})
  }
}

function isWebp(b) {
  return (
    b.length >= 30 &&
    b.toString('ascii', 0, 4) === 'RIFF' &&
    b.toString('ascii', 8, 12) === 'WEBP'
  )
}

function parseWebp(b) {
  if (!isWebp(b)) throw new Error('Invalid WebP')
  const c = b.toString('ascii', 12, 16)
  if (c === 'VP8 ') {
    return {
      width: b.readUInt16LE(26) & 0x3fff,
      height: b.readUInt16LE(28) & 0x3fff,
      isAnimated: false
    }
  }
  if (c === 'VP8L') {
    return {
      width: 1 + (b[21] | ((b[22] & 0x3f) << 8)),
      height: 1 + ((b[22] >> 6) | (b[23] << 2) | ((b[24] & 0x0f) << 10)),
      isAnimated: false
    }
  }
  if (c === 'VP8X') {
    return {
      width: 1 + b.readUIntLE(24, 3),
      height: 1 + b.readUIntLE(27, 3),
      isAnimated: (b[20] & 2) !== 0
    }
  }
  throw new Error('Unsupported WebP chunk')
}

function makeRiffChunk(fourcc, payload) {
  const hdr = Buffer.alloc(8)
  hdr.write(fourcc, 0, 4, 'ascii')
  hdr.writeUInt32LE(payload.length, 4)
  return (payload.length & 1) === 1
    ? Buffer.concat([hdr, payload, Buffer.from([0])])
    : Buffer.concat([hdr, payload])
}

function buildExifPayload(packName, author) {
  const json = Buffer.from(JSON.stringify({
    'sticker-pack-id': 'com.jamvanhax0r.fionybot',
    'sticker-pack-name': packName,
    'sticker-pack-publisher': author,
    emojis: ['🔊']
  }), 'utf8')
  const tiff = Buffer.from([
    0x49, 0x49, 0x2a, 0x00,
    0x08, 0x00, 0x00, 0x00,
    0x01, 0x00, 0x41, 0x57,
    0x07, 0x00, 0x00, 0x00,
    0x00, 0x00, 0x16, 0x00,
    0x00, 0x00
  ])
  tiff.writeUInt32LE(json.length, 14)
  return Buffer.concat([tiff, json])
}

function injectWebpExif(webpBuf, packName = STICKER_PACK, author = STICKER_AUTHOR) {
  const info = parseWebp(webpBuf)
  const chunks = []
  let vp8xPayload = null
  let hasAlpha = false
  let offset = 12

  while (offset + 8 <= webpBuf.length) {
    const fourcc = webpBuf.toString('ascii', offset, offset + 4)
    const size = webpBuf.readUInt32LE(offset + 4)
    const start = offset + 8
    const end = Math.min(start + size, webpBuf.length)
    const payload = webpBuf.subarray(start, end)
    offset = start + size + (size & 1)

    if (fourcc === 'EXIF') continue
    if (fourcc === 'VP8X') {
      vp8xPayload = Buffer.from(payload)
      continue
    }
    if (fourcc === 'ALPH') hasAlpha = true
    if (fourcc === 'VP8L' && payload.length >= 5 && (payload[4] & 0x10) !== 0) hasAlpha = true
    chunks.push(makeRiffChunk(fourcc, payload))
  }

  if (vp8xPayload && vp8xPayload.length >= 10) {
    vp8xPayload[0] |= 0x08
  } else {
    vp8xPayload = Buffer.alloc(10)
    vp8xPayload[0] = 0x08 | (hasAlpha ? 0x10 : 0) | (info.isAnimated ? 0x02 : 0)
    vp8xPayload.writeUIntLE(Math.max(0, info.width - 1), 4, 3)
    vp8xPayload.writeUIntLE(Math.max(0, info.height - 1), 7, 3)
  }

  const exifChunk = makeRiffChunk('EXIF', buildExifPayload(packName, author))
  const body = Buffer.concat([makeRiffChunk('VP8X', vp8xPayload), ...chunks, exifChunk])
  const header = Buffer.alloc(12)
  header.write('RIFF', 0, 4, 'ascii')
  header.writeUInt32LE(body.length + 4, 4)
  header.write('WEBP', 8, 4, 'ascii')
  return Buffer.concat([header, body])
}

async function encodeVideoWebp(tmpPath, preset) {
  const vf = `fps=${preset.fps},scale=${preset.size}:${preset.size}:force_original_aspect_ratio=decrease:flags=bilinear,setsar=1,format=rgba,pad=${preset.size}:${preset.size}:(ow-iw)/2:(oh-ih)/2:color=0x00000000`
  return runFFmpeg([
    '-v', 'error',
    '-threads', '0',
    '-i', tmpPath,
    '-t', String(preset.dur),
    '-vf', vf,
    '-c:v', 'libwebp',
    '-pix_fmt', 'yuva420p',
    '-lossless', '0',
    '-compression_level', String(preset.level),
    '-q:v', String(preset.q),
    '-loop', '0',
    '-an',
    '-vsync', '0',
    '-f', 'webp',
    'pipe:1'
  ])
}

async function toWebp(input, isVideo = false) {
  let webpBuf
  if (isWebp(input)) {
    webpBuf = input
  } else if (!isVideo) {
    try {
      const sharp = (await import('sharp')).default
      webpBuf = await sharp(input)
        .resize(512, 512, {
          fit: 'contain',
          background: { r: 0, g: 0, b: 0, alpha: 0 }
        })
        .webp({ quality: 85 })
        .toBuffer()
    } catch {
      webpBuf = await runFFmpeg([
        '-v', 'error',
        '-threads', '0',
        '-i', 'pipe:0',
        '-frames:v', '1',
        '-vf', 'scale=512:512:force_original_aspect_ratio=decrease:flags=bilinear,setsar=1,format=rgba,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000',
        '-c:v', 'libwebp',
        '-pix_fmt', 'yuva420p',
        '-f', 'webp',
        'pipe:1'
      ], input)
    }
  } else {
    const tmpPath = join(tmpdir(), `saudio-vid-${randomBytes(6).toString('hex')}.bin`)
    await writeFile(tmpPath, input)
    try {
      const startIdx = input.length > 1.5 * 1024 * 1024 ? 1 : 0
      for (let i = startIdx; i < VIDEO_PRESETS.length; i++) {
        webpBuf = await encodeVideoWebp(tmpPath, VIDEO_PRESETS[i])
        if (webpBuf.length <= MAX_STICKER_BYTES - 2048) break
      }
    } finally {
      unlink(tmpPath).catch(() => {})
    }
  }

  const finalBuf = injectWebpExif(webpBuf, STICKER_PACK, STICKER_AUTHOR)
  if (finalBuf.length > MAX_STICKER_BYTES) {
    throw new Error(`Ukuran stiker masih kebesaran (${(finalBuf.length / 1024).toFixed(0)}KB / maks 950KB). Potong durasinya dulu ya.`)
  }
  return finalBuf
}

function mediaDomainInfo(keyBuf) {
  return ld(74, Buffer.concat([Buffer.from([0x08, 0x01]), ld(2, keyBuf)]))
}

async function processAudioSticker(ctx, audioBuf, visual) {
  await ctx.react('⏳').catch(() => {})

  try {
    const MessageProto = Zapo.proto?.Message
    if (!MessageProto?.AudioMessage || !MessageProto?.StickerMessage) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('⚠️ Encoder AudioMessage/StickerMessage tidak ditemukan di `zapo-js`.')
    }

    const [opus, stickerBuf] = await Promise.all([
      toOpus(audioBuf),
      toWebp(visual.buf, visual.isVideo)
    ])
    const webp = parseWebp(stickerBuf)

    const [a, s] = await Promise.all([
      ctx.client.message.upload(opus.buf, { type: 'audio', mimetype: opus.mimetype }),
      ctx.client.message.upload(stickerBuf, { type: 'sticker', mimetype: 'image/webp' })
    ])

    const aKey = toBufStrict(a.mediaKey)
    const sKey = toBufStrict(s.mediaKey)

    const audioBytes = Buffer.concat([
      Buffer.from(MessageProto.AudioMessage.encode({
        url: a.url,
        mimetype: opus.mimetype,
        fileSha256: toBufStrict(a.fileSha256),
        fileEncSha256: toBufStrict(a.fileEncSha256),
        fileLength: a.fileLength ?? opus.buf.length,
        mediaKey: aKey,
        directPath: a.directPath,
        mediaKeyTimestamp: a.mediaKeyTimestamp || Math.floor(Date.now() / 1000)
      }).finish()),
      ld(17, mediaDomainInfo(aKey))
    ])

    const stickerBase = Buffer.concat([
      Buffer.from(MessageProto.StickerMessage.encode({
        url: s.url,
        fileSha256: toBufStrict(s.fileSha256),
        fileEncSha256: toBufStrict(s.fileEncSha256),
        mediaKey: sKey,
        mimetype: 'image/webp',
        height: webp.height,
        width: webp.width,
        directPath: s.directPath,
        fileLength: s.fileLength ?? stickerBuf.length,
        mediaKeyTimestamp: s.mediaKeyTimestamp || Math.floor(Date.now() / 1000),
        isAnimated: webp.isAnimated,
        stickerSentTs: Date.now()
      }).finish()),
      ld(17, Buffer.concat([
        mediaDomainInfo(sKey),
        ld(82, varint(13001))
      ]))
    ])

    const futureProofBody = ld(1, ld(26, Buffer.concat([stickerBase, ld(26, audioBytes)])))
    const secret = randomBytes(32)
    const secretHex = secret.toString('hex')
    const rawField134 = ld(134, futureProofBody)

    const payload = {
      extendedTextMessage: { text: ' ' },
      messageContextInfo: {
        messageSecret: secret
      }
    }

    const originalEncode = MessageProto.encode
    MessageProto.encode = function (msg, w) {
      const msgSecret = msg?.messageContextInfo?.messageSecret
      if (msgSecret && toBufStrict(msgSecret).toString('hex') === secretHex) {
        const cleanMsg = { messageContextInfo: msg.messageContextInfo }
        const out = originalEncode.call(this, cleanMsg, w)
        if (out && typeof out.uint32 === 'function') {
          out.uint32((134 << 3) | 2).bytes(futureProofBody)
          return out
        }
        if (out instanceof Uint8Array) {
          return Buffer.concat([Buffer.from(out), rawField134])
        }
        return out
      }
      return originalEncode.call(this, msg, w)
    }

    try {
      await ctx.client.message.send(ctx.chat, payload, {
        additionalAttributes: { type: 'text' }
      })
    } finally {
      MessageProto.encode = originalEncode
    }

    await ctx.react('✅').catch(() => {})
  } catch (e) {
    await ctx.react('❎').catch(() => {})
    return ctx.reply('❌ Gagal bikin Sticker Audio:\n' + String(e.message || e).slice(0, 300))
  }
}

export default {
  name: 'saudio',
  aliases: ['stickeraudio', 'sa'],
  tags: 'sticker',
  limit: true,
  cooldown: 5000,
  description: 'Gabungin gambar/stiker/video + audio jadi Sticker Audio',

  async run(ctx) {
    const raw = (ctx.text || '').trim().toLowerCase()
    if (/^(reset|del|hapus|cancel|batal)$/.test(raw)) {
      MEM.delete(ctx.sender)
      return ctx.reply('🗑️ Sesi Sticker Audio dibuang.')
    }

    const event = getEvent(ctx)
    const rawMessage = event?.message ?? event
    const ctxInfo = getContextInfo(rawMessage)
    const quoted = ctxInfo?.quotedMessage ?? null

    const [qMedia, aMedia] = await Promise.all([
      extractMedia(quoted),
      extractMedia(rawMessage)
    ])

    let audioBuf = null
    let visual = null

    for (const item of [qMedia, aMedia]) {
      if (!item) continue
      if (item.kind === 'audio' && !audioBuf) audioBuf = item.buf
      if (item.kind === 'visual' && !visual) visual = { buf: item.buf, isVideo: item.isVideo }
    }

    const saved = getSession(ctx.sender) || { audioBuf: null, visual: null }
    if (audioBuf) saved.audioBuf = audioBuf
    if (visual) saved.visual = visual

    if (!saved.audioBuf && saved.visual?.isVideo) {
      await ctx.react('⏳').catch(() => {})
      const extractedAudio = await extractAudioFromVideo(saved.visual.buf)
      if (extractedAudio) {
        MEM.delete(ctx.sender)
        return processAudioSticker(ctx, extractedAudio, saved.visual)
      }
    }

    if (saved.audioBuf && saved.visual) {
      MEM.delete(ctx.sender)
      return processAudioSticker(ctx, saved.audioBuf, saved.visual)
    }

    if (saved.audioBuf || saved.visual) {
      setSession(ctx.sender, saved)
      if (saved.audioBuf) {
        return ctx.reply('✅ Audio tersimpan. Sekarang kirim/reply *gambar, stiker, atau video* dengan `.saudio`.\n⏳ Sesi berlaku 5 menit.')
      }
      return ctx.reply('✅ Media visual tersimpan. Sekarang kirim/reply *audio/VN* dengan `.saudio`.\n⏳ Sesi berlaku 5 menit.')
    }

    return ctx.reply(HELP)
  }
}