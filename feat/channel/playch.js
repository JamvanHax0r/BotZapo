/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * playch.js — Play Lagu ke Channel
 */
import { ytMusicPlay } from '../../scraper/YTMUSIC.js'
import { spawn } from 'node:child_process'
import { writeFile, copyFile, unlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const CHANNEL_JID = '120363401132948030@newsletter'

const DEBUG_SAVE = false

const rmSafe = (p) => unlink(p).catch(() => {})

const toOpusFile = async (buffer) => {
  const id = Date.now() + '_' + Math.random().toString(36).slice(2)
  const inp = join(tmpdir(), `playch_in_${id}`)
  const out = join(tmpdir(), `playch_out_${id}.ogg`)

  await writeFile(inp, buffer)

  try {
    await new Promise((resolve, reject) => {
      const ff = spawn('ffmpeg', [
        '-y',
        '-i', inp,
        '-vn',
        '-map_metadata', '-1',
        '-c:a', 'libopus',
        '-b:a', '64k',
        '-vbr', 'on',
        '-ar', '48000',
        '-ac', '1',
        '-f', 'ogg',
        out
      ])

      let stderr = ''
      ff.stderr.on('data', (d) => { stderr += d.toString() })
      ff.on('error', reject)
      ff.on('close', (code) => {
        if (code === 0) resolve()
        else reject(new Error(`FFmpeg exit ${code}\n${stderr.slice(-400)}`))
      })
    })
  } catch (e) {
    await rmSafe(out)
    throw e
  } finally {
    await rmSafe(inp)
  }

  return out
}

export default {
  name: 'playch',
  aliases: ['ytmch', 'musicch'],
  tags: 'channel',
  description: 'Memutar lagu dari YT Music langsung ke Channel',

  async run(ctx) {
    let oggPath = null

    try {
      let query = (ctx.text || '').trim()

      if (query.startsWith('.playch') || query.startsWith('.ytmch') || query.startsWith('.musicch')) {
        query = query.replace(/^\.\w+\s+/i, '').trim()
      }

      if (!query) {
        return ctx.reply('⚠️ Masukkan judul lagu yang mau diputar.\nContoh: `.playch JKT48 - Rapsodi`')
      }

      if (typeof ctx.client?.newsletter?.send !== 'function') {
        return ctx.reply('❌ ctx.client.newsletter.send tidak ditemukan. Cek versi zapo-js / isi ctx.client di core/context.js')
      }

      await ctx.react('⏳').catch(() => {})

      const res = await ytMusicPlay(query)

      if (!res.status) {
        await ctx.react('❎').catch(() => {})
        return ctx.reply('❌ Gagal memutar lagu: ' + res.error)
      }

      const { title, artist, duration, buffer } = res.data

      if (!buffer || !buffer.length) {
        await ctx.react('❎').catch(() => {})
        return ctx.reply('❌ Buffer audio kosong dari scraper.')
      }

      oggPath = await toOpusFile(buffer)

      if (DEBUG_SAVE) {
        await copyFile(oggPath, './debug.ogg').catch(() => {})
      }

      const caption = `🎵 *${title}*\n👤 *Artis / Channel:* ${artist}\n⏱️ *Durasi:* ${duration}\n\n> _✨ Powered by FionyVerse_`

      await ctx.client.newsletter.send(CHANNEL_JID, caption)

      await ctx.client.newsletter.send(CHANNEL_JID, {
        type: 'audio',
        media: oggPath,
        mimetype: 'audio/ogg; codecs=opus',
        ptt: true
      })

      await ctx.react('✅').catch(() => {})
      return ctx.reply(`✅ Lagu *${title}* berhasil mengudara di Channel!`)

    } catch (e) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Terjadi kesalahan runtime:\n\n' + String(e.stack || e).slice(0, 800))
    } finally {
      if (oggPath) await rmSafe(oggPath)
    }
  }
}