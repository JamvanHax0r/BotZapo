/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * infogempa.js — Informasi Gempa Feature
 */
import https from 'node:https'
import axios from 'axios'
import sharp from 'sharp'
import { JHGEMPA } from '../../scraper/GEMPA.js'

const MAX_IMAGE_SIZE = 10 * 1024 * 1024
const httpsAgent = new https.Agent({ rejectUnauthorized: false })

function parseResult(result) {
  if (typeof result === 'string') {
    try {
      return JSON.parse(result)
    } catch {
      throw new Error('Respons scraper bukan JSON yang valid.')
    }
  }
  return result
}

function firstValue(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      return String(value).trim()
    }
  }
  return ''
}

function detectMime(buffer) {
  if (buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47) {
    return 'image/png'
  }

  if (buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff) {
    return 'image/jpeg'
  }

  if (buffer.length >= 6) {
    const signature = buffer.toString('ascii', 0, 6)
    if (signature === 'GIF87a' || signature === 'GIF89a') {
      return 'image/gif'
    }
  }

  if (buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP') {
    return 'image/webp'
  }

  return ''
}

async function downloadImage(url) {
  const parsedUrl = new URL(url)
  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    throw new Error('Protocol URL gambar tidak valid.')
  }

  const res = await axios.get(parsedUrl.href, {
    responseType: 'arraybuffer',
    timeout: 30000,
    maxRedirects: 5,
    httpsAgent,
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      'Accept': 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
      'Referer': 'https://www.bmkg.go.id/'
    }
  })

  const rawBuffer = Buffer.from(res.data)

  if (!rawBuffer.length) {
    throw new Error('File gambar kosong.')
  }

  if (rawBuffer.length > MAX_IMAGE_SIZE) {
    throw new Error('Ukuran gambar melebihi batas 10 MB.')
  }

  const detected = detectMime(rawBuffer)
  if (!detected) {
    throw new Error('Format file gambar tidak dikenali.')
  }

  const cleanBuffer = await sharp(rawBuffer)
    .rotate()
    .resize(1280, 1280, { fit: 'inside', withoutEnlargement: true })
    .toColorspace('srgb')
    .jpeg({ quality: 88, progressive: false })
    .toBuffer()

  return { buffer: cleanBuffer, mimetype: 'image/jpeg' }
}

function collectImageUrls(data) {
  const urls = new Set()
  const direct = [
    data.imageUrl,
    data.image_url,
    data.shakemapUrl,
    data.media?.find((item) => item?.type === 'image')?.url
  ]

  for (const u of direct) {
    if (u && typeof u === 'string' && /^https?:\/\//i.test(u.trim())) {
      urls.add(u.trim())
    }
  }

  const shakemap = firstValue(data.shakemap, data.Shakemap)
  if (shakemap) {
    const clean = shakemap.replace(/^\/+/, '')
    urls.add(`https://static.bmkg.go.id/${clean}`)
    urls.add(`https://data.bmkg.go.id/DataMKG/TEWS/${clean}`)
  }

  return [...urls]
}

function formatCaption(data) {
  const tanggal = firstValue(data.tanggal, data.Tanggal)
  const jam = firstValue(data.jam, data.Jam)
  const waktu = firstValue(
    [tanggal, jam].filter(Boolean).join(' '),
    data.datetime,
    data.DateTime
  )

  const lokasi = firstValue(
    data.lokasi,
    data.wilayah,
    data.Wilayah,
    data.location,
    data.Location
  )

  const magnitude = firstValue(data.magnitude, data.Magnitude)
  const kedalaman = firstValue(data.kedalaman, data.Kedalaman)
  const lintang = firstValue(data.lintang, data.Lintang)
  const bujur = firstValue(data.bujur, data.Bujur)
  const potensi = firstValue(data.potensi, data.Potensi)
  const dirasakan = firstValue(data.dirasakan, data.Dirasakan)

  return [
    '🌏 *INFO GEMPA TERBARU*',
    '',
    `📅 *Waktu:* ${waktu || '-'}`,
    `📍 *Lokasi:* ${lokasi || '-'}`,
    `📊 *Magnitudo:* ${magnitude ? `${magnitude} M` : '-'}`,
    `⬇️ *Kedalaman:* ${kedalaman || '-'}`,
    `🧭 *Koordinat:* ${lintang || bujur ? `${lintang || '-'}, ${bujur || '-'}` : '-'}`,
    `⚠️ *Potensi:* ${potensi || '-'}`,
    `📳 *Dirasakan:* ${dirasakan || '-'}`,
    '',
    'Sumber: BMKG (Badan Meteorologi, Klimatologi, dan Geofisika)'
  ].join('\n')
}

export default {
  name: 'infogempa',
  aliases: ['gempa'],
  tags: 'tools',
  limit: false,
  description: 'Cek info gempa terbaru dari BMKG',

  async run(ctx) {
    await ctx.react('⏳').catch(() => {})

    let result
    try {
      result = parseResult(await JHGEMPA())
    } catch (error) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply(
        '❌ Gagal mengambil info gempa: ' +
        String(error.message || error).slice(0, 200)
      )
    }

    if (!result?.status || !result?.data) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply(
        '❌ Data gempa tidak tersedia: ' +
        String(result?.error || 'Respons scraper tidak lengkap.').slice(0, 200)
      )
    }

    const data = result.data
    const caption = formatCaption(data)
    const imageUrls = collectImageUrls(data)

    for (const url of imageUrls) {
      try {
        const { buffer, mimetype } = await downloadImage(url)

        const sendRes = await ctx.client.message.send(ctx.chat, {
          type: 'image',
          media: buffer,
          mimetype,
          caption
        })

        if (sendRes?.ack?.error) {
          throw new Error(`WA ACK error: ${JSON.stringify(sendRes.ack)}`)
        }

        await ctx.react('✅').catch(() => {})
        return
      } catch (error) {
        console.log(
          '[InfoGempa] Gagal kirim gambar:',
          url,
          String(error.cause?.message || error.message || error)
        )
      }
    }

    await ctx.reply(caption)
    await ctx.react('✅').catch(() => {})
  }
}