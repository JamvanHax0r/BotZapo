/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * YTMUSIC.js — YT Music Search & Download
 */
import { Innertube } from 'youtubei.js'
import { spawn } from 'node:child_process'
import { promises as fs } from 'node:fs'
import path from 'node:path'
import os from 'node:os'

export async function ytMusicPlay(query) {
  try {
    const yt = await Innertube.create({ generate_session_locally: true })
    const res = await yt.music.search(query, { type: 'song' })

    let pick = null
    for (const shelf of res.contents ?? []) {
      for (const it of shelf.contents ?? []) {
        if (it.id) {
          pick = it
          break
        }
      }
      if (pick) break
    }

    if (!pick) throw new Error('Lagu tidak ditemukan.')

    const metadata = {
      id: pick.id,
      title: pick.title ?? pick.name ?? '(tanpa judul)',
      artist: (pick.artists ?? []).map((a) => a.name).join(', ') || pick.author?.name || '-',
      album: pick.album?.name ?? '-',
      duration: pick.duration?.text ?? '-'
    }

    const url = `https://music.youtube.com/watch?v=${pick.id}`
    const tmpDir = os.tmpdir()
    const fileName = `ytm_${Date.now()}_${pick.id}.m4a`
    const filePath = path.join(tmpDir, fileName)

    await new Promise((resolve, reject) => {
      const args = [
        '-x', '--audio-format', 'm4a', '--audio-quality', '0',
        '--embed-metadata', '--embed-thumbnail',
        '--no-playlist',
        '-o', filePath,
        url
      ]

      const p = spawn('yt-dlp', args)
      p.on('error', (e) => reject(new Error(e.code === 'ENOENT' ? 'yt-dlp belum terinstal' : e.message)))
      p.on('close', (code) => code === 0 ? resolve() : reject(new Error(`yt-dlp exit code ${code}`)))
    })

    const buffer = await fs.readFile(filePath)
    await fs.unlink(filePath).catch(() => {})

    return {
      status: true,
      data: {
        ...metadata,
        buffer,
        mimetype: 'audio/mp4'
      }
    }
  } catch (error) {
    return { status: false, error: error.message }
  }
}
