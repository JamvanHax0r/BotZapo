/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * gitclone.js — Git Clone feature
 */

import { JHGITCLONE } from '../../scraper/GIT-CLONE.js'

const GITHUB_URL_REGEX = /https?:\/\/(?:www\.)?github\.com\/[\w.-]+\/[\w.-]+(?:\/[^\s]*)?/i

function extractUrl(ctx) {
  const text = (ctx.text || '').trim()
  const match = text.match(GITHUB_URL_REGEX)
  if (match) return match[0]

  const quoted = ctx.message?.extendedTextMessage?.contextInfo?.quotedMessage
  const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || ''
  const quotedMatch = quotedText.match(GITHUB_URL_REGEX)

  return quotedMatch?.[0] || null
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export default {
  name: 'gitclone',
  aliases: ['gitdl', 'githubdl'],
  tags: 'downloader',
  limit: true,
  description: 'Download repo publik GitHub dalam format ZIP',

  async run(ctx) {
    const url = extractUrl(ctx)

    if (!url) {
      return ctx.reply(
        '📦 *GITHUB REPO DOWNLOADER*\n\n' +
        'Kirim link repo publik GitHub atau reply pesan yang berisi link.\n\n' +
        '*Contoh:*\n' +
        '`.gitclone https://github.com/owner/repo`'
      )
    }

    await ctx.react('⏳').catch(() => {})

    const result = await JHGITCLONE(url)

    if (!result.status || !result.data?.buffer) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Gagal download: ' + (result.error || 'Arsip repo tidak ditemukan.'))
    }

    try {
      const { owner, repo, branch, fileName, size, buffer } = result.data

      await ctx.client.message.send(ctx.chat, {
        type: 'document',
        media: buffer,
        mimetype: 'application/zip',
        fileName,
        caption:
          `📦 *GITHUB REPO DOWNLOADER*\n\n` +
          `- *Repo:* ${owner}/${repo}\n` +
          `- *Branch:* ${branch}\n` +
          `- *Ukuran:* ${formatSize(size)}`
      })

      await ctx.react('✅').catch(() => {})
    } catch (error) {
      await ctx.react('❎').catch(() => {})
      return ctx.reply('❌ Error: ' + String(error.message || error).slice(0, 250))
    }
  }
}