/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * GIT-CLONE.js — Git Clone scraper
 */

import axios from 'axios'

const API_BASE = 'https://api.github.com'
const MAX_ARCHIVE_SIZE = 50 * 1024 * 1024

function parseGitHubUrl(input) {
  let parsed

  try {
    parsed = new URL(input)
  } catch {
    throw new Error('URL GitHub tidak valid.')
  }

  if (parsed.protocol !== 'https:' || parsed.hostname !== 'github.com') {
    throw new Error('Link harus berasal dari github.com.')
  }

  const parts = parsed.pathname.split('/').filter(Boolean)
  const owner = parts[0]
  const repo = parts[1]?.replace(/\.git$/i, '')

  if (!owner || !repo || !/^[\w.-]+$/.test(owner) || !/^[\w.-]+$/.test(repo)) {
    throw new Error('Format link repo GitHub tidak valid.')
  }

  return { owner, repo }
}

export async function JHGITCLONE(input) {
  try {
    const { owner, repo } = parseGitHubUrl(input)
    const headers = {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'FionyBot-GitDownloader'
    }

    const repoRes = await axios.get(
      `${API_BASE}/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`,
      {
        headers,
        timeout: 20000,
        maxContentLength: 1024 * 1024
      }
    )

    if (repoRes.data?.private) {
      throw new Error('Repo private tidak bisa didownload.')
    }

    const branch = repoRes.data?.default_branch
    if (!branch) {
      throw new Error('Branch default repo tidak ditemukan.')
    }

    const archiveUrl =
      `https://codeload.github.com/${encodeURIComponent(owner)}/` +
      `${encodeURIComponent(repo)}/zip/refs/heads/${encodeURIComponent(branch)}`

    const archiveRes = await axios.get(archiveUrl, {
      responseType: 'arraybuffer',
      timeout: 120000,
      maxContentLength: MAX_ARCHIVE_SIZE,
      maxBodyLength: MAX_ARCHIVE_SIZE,
      headers: {
        'User-Agent': 'FionyBot-GitDownloader'
      }
    })

    const buffer = Buffer.from(archiveRes.data)
    if (!buffer.length) throw new Error('Arsip ZIP kosong.')

    return {
      status: true,
      data: {
        owner,
        repo,
        branch,
        fileName: `${repo}-${branch}.zip`,
        size: buffer.length,
        buffer
      }
    }
  } catch (error) {
    return {
      status: false,
      error: String(error.response?.data?.message || error.message || 'Gagal mengunduh repo.').slice(0, 250)
    }
  }
}
