/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * FB-DL.js — Facebook Direct Scraper
 *
 * Kode Lama
 * https://paste.myconan.net/686597-48ae60f3
 */

import axios from 'axios'
import * as cheerio from 'cheerio'

export async function JHFBDL(url) {
  const baseRes = { status: true, author_skrep: 'JH a.k.a Dhika', kesayangan: 'Fiony Alveria♡', data: {} }

  const jantung = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
    'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
    'Sec-Ch-Ua': '"Chromium";v="131", "Not_A Brand";v="24"',
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'Upgrade-Insecure-Requests': '1',
    'Referer': 'https://www.facebook.com/'
  }
  const jantungMobile = {
    ...jantung,
    'User-Agent': 'Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
    'Sec-Ch-Ua-Mobile': '?1',
    'Sec-Ch-Ua-Platform': '"Android"'
  }

  const jar = {}
  const simpanCookie = (res) => {
    for (const c of res?.headers?.['set-cookie'] || []) {
      const p = c.split(';')[0]
      const i = p.indexOf('=')
      if (i > 0) jar[p.slice(0, i).trim()] = p.slice(i + 1).trim()
    }
  }
  const cookieStr = () => Object.entries(jar).map(([k, v]) => `${k}=${v}`).join('; ')

  const ambil = async (u, mobile = false) => {
    const res = await axios.get(u, {
      headers: {
        ...(mobile ? jantungMobile : jantung),
        'Referer': `https://${new URL(u).hostname}/`,
        ...(cookieStr() ? { Cookie: cookieStr() } : {})
      },
      timeout: 20000,
      maxRedirects: 10,
      responseType: 'text',
      validateStatus: () => true
    })
    simpanCookie(res)
    return {
      html: typeof res?.data === 'string' ? res.data : '',
      fin: res?.request?.res?.responseUrl || res?.request?.responseURL || u,
      code: res?.status || 0
    }
  }

  const unesc = (s) => {
    if (!s) return ''
    try { return JSON.parse(`"${s}"`) } catch { return s.replace(/\\\//g, '/') }
  }
  const bersih = (s) => unesc(s).replace(/&amp;/g, '&').trim()
  const kenaWall = (r) => !r?.html || r.html.length < 2000 || /login\.php|\/checkpoint\//i.test(r.fin || '') || />You must log in to continue|id="login_form"|id="loginbutton"/.test(r.html)

  const b64obj = (s) => {
    try { return JSON.parse(Buffer.from(s, 'base64').toString('utf8')) } catch {}
    try { return JSON.parse(atob(s)) } catch {}
    return null
  }
  const bacaEfg = (u) => {
    const m = u.match(/[?&]efg=([^&]+)/)
    if (!m) return null
    let b = m[1]
    try { b = decodeURIComponent(b) } catch {}
    b = b.replace(/-/g, '+').replace(/_/g, '/')
    while (b.length % 4) b += '='
    return b64obj(b)
  }
  const angka = (s, sat) => {
    const n = parseFloat(String(s).replace(/\./g, '').replace(',', '.'))
    const t = String(sat || '').toLowerCase()
    const mult = /^(rb|ribu|k)$/.test(t) ? 1e3 : /^(jt|juta|m)$/.test(t) ? 1e6 : 1
    return Math.round(n * mult) || 0
  }
  const buangStats = (s) => String(s || '').replace(/^[\d.,]+\s*(?:rb|jt|ribu|juta|K|M)?\s*(?:tayangan|views|penonton)[^|]*\|\s*/i, '').trim()

  const ekstrak = (html, fin, targetId) => {
    const $ = cheerio.load(html)
    const meta = (p) => $(`meta[property="${p}"]`).attr('content') || $(`meta[name="${p}"]`).attr('content') || ''
    const polos = html.replace(/\\\//g, '/').replace(/\\u([0-9a-fA-F]{4})/g, (_, h) => String.fromCharCode(parseInt(h, 16)))
    const pick = (re) => { const m = html.match(re); return m ? bersih(m[1]) : '' }

    const ms = html.match(/"playable_duration_in_ms"\s*:\s*(\d+)/)
    const sec = html.match(/"length_in_second"\s*:\s*([\d.]+)/) || html.match(/"playable_duration"\s*:\s*([\d.]+)/)
    const duration = ms ? Math.round(parseInt(ms[1], 10) / 1000) : (sec ? Math.round(parseFloat(sec[1])) : 0)

    const vlist = []
    const masukV = (raw, quality, rank) => {
      const u = bersih(raw)
      if (!/^https:\/\//.test(u) || !/fbcdn\.net|facebook\.com|fbsbx\.com/.test(u)) return
      if (/\.(m3u8|mpd)(\?|$)/i.test(u)) return
      const key = u.split('?')[0]
      if (vlist.some((x) => x.key === key)) return
      const efg = bacaEfg(u)
      const tag = String(efg?.vencode_tag || u.match(/[?&]tag=([^&]+)/)?.[1] || '')
      const bitrate = parseInt(efg?.bitrate || u.match(/[?&]bitrate=(\d+)/)?.[1] || '0', 10) || 0
      const muxed = rank >= 3 || !efg || /^xpv_progressive\./.test(tag) || /sve_sd/.test(tag)
      const audio = /audio/i.test(tag)
      vlist.push({ url: u, quality, rank, key, efg, bitrate, muxed, audio })
    }
    for (const m of html.matchAll(/"browser_native_hd_url"\s*:\s*"([^"]+)"/g)) masukV(m[1], 'HD', 4)
    for (const m of html.matchAll(/"playable_url_quality_hd"\s*:\s*"([^"]+)"/g)) masukV(m[1], 'HD', 4)
    for (const m of html.matchAll(/"browser_native_sd_url"\s*:\s*"([^"]+)"/g)) masukV(m[1], 'SD', 3)
    for (const m of html.matchAll(/"playable_url"\s*:\s*"([^"]+)"/g)) masukV(m[1], 'SD', 3)
    for (const m of html.matchAll(/"progressive_urls"\s*:\s*(\[[^\]]*\])/g)) {
      try {
        for (const p of JSON.parse(m[1])) {
          const q = String(p?.metadata?.quality || 'sd')
          const hd = /hd|720|1080/i.test(q)
          masukV(p?.progressive_url || p?.url || '', hd ? 'HD' : 'SD', hd ? 4 : 3)
        }
      } catch {}
    }
    for (const m of html.matchAll(/video_redirect\/\?src=([^"&'\s]+)/g)) {
      try { masukV(decodeURIComponent(m[1]), 'SD', 3) } catch {}
    }
    for (const m of polos.matchAll(/https:\/\/(?:video|scontent)[^"'\s<>]+?\.(?:mp4|m4v)(?:\?[^"'\s<>]*)?/g)) masukV(m[0], 'AUTO', 1)

    let asset = null
    if (targetId) {
      const hit = vlist.find((x) => x.efg?.video_id && String(x.efg.video_id) === String(targetId))
      if (hit?.efg?.xpv_asset_id) asset = String(hit.efg.xpv_asset_id)
    }
    if (!asset) {
      const prog = vlist.filter((x) => x.muxed && !x.audio && x.efg?.xpv_asset_id)
      const pilih = (duration && prog.find((x) => Number(x.efg.duration_s) === duration)) || prog[0]
      if (pilih) asset = String(pilih.efg.xpv_asset_id)
    }
    let pool = vlist
    if (asset) pool = vlist.filter((x) => (x.efg?.xpv_asset_id ? String(x.efg.xpv_asset_id) === asset : x.rank >= 3))
    const playable = pool.filter((x) => x.muxed && !x.audio)
    const terbaik = {}
    for (const x of playable) {
      const q = x.quality === 'AUTO' ? (x.bitrate >= 500000 ? 'HD' : 'SD') : x.quality
      if (!terbaik[q] || x.bitrate > terbaik[q].bitrate) terbaik[q] = { quality: q, url: x.url, bitrate: x.bitrate }
    }
    const videos = []
    if (terbaik.HD) videos.push({ quality: 'HD', url: terbaik.HD.url })
    if (terbaik.SD) videos.push({ quality: 'SD', url: terbaik.SD.url })

    const imap = {}
    for (const m of polos.matchAll(/https:\/\/scontent[^"'\s<>]+?\.(?:jpg|jpeg|png|webp)(?:\?[^"'\s<>]*)?/g)) {
      const u = bersih(m[0])
      if (/rsrc\.php|emoji/i.test(u)) continue
      const nama = (u.split('?')[0].split('/').pop() || '').toLowerCase()
      if (!nama) continue
      let skor = 99999
      const sm = u.match(/_s(\d+)x(\d+)/)
      const pm = u.match(/_p(\d+)x(\d+)/)
      if (sm) skor = parseInt(sm[1], 10)
      else if (pm) skor = parseInt(pm[1], 10)
      if (skor < 200) continue
      if (!imap[nama] || skor > imap[nama].skor) imap[nama] = { url: u, skor }
    }
    const ogI = meta('og:image') || meta('twitter:image')
    if (!Object.keys(imap).length && ogI && /scontent/.test(ogI)) imap.og = { url: ogI, skor: 1 }
    const images = Object.values(imap).sort((a, b) => b.skor - a.skor).map((x) => x.url)

    let caption = buangStats(meta('og:description') || meta('description'))
    if (!caption) caption = pick(/"savable_description"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/)
    if (!caption) {
      for (const m of html.matchAll(/"message"\s*:\s*\{\s*"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
        const t = bersih(m[1])
        if (t.length > caption.length) caption = t
      }
    }
    let author = pick(/"owner"\s*:\s*\{[\s\S]{0,400}?"name"\s*:\s*"([^"]+)"/)
      || pick(/"video_owner"\s*:\s*\{[\s\S]{0,200}?"name"\s*:\s*"([^"]+)"/)
      || pick(/ownerName\s*:\s*"([^"]+)"/)
    if (!author && /mbasic|m\.facebook/.test(fin || '')) author = $('h3 a').first().text().trim() || $('h3 strong').first().text().trim()
    const ogTitle = meta('og:title') || $('title').text() || ''
    let title = buangStats(ogTitle.replace(/\s*\|\s*Facebook\s*$/i, ''))
    if (author && title.endsWith(`| ${author}`)) title = title.slice(0, title.length - author.length - 2).trim()
    if (title && caption && title === caption.trim()) title = ''
    let thumbnail = pick(/"preferred_thumbnail"\s*:\s*\{\s*"image"\s*:\s*\{\s*"uri"\s*:\s*"([^"]+)"/)
      || pick(/"thumbnailImage"\s*:\s*\{\s*"uri"\s*:\s*"([^"]+)"/)
    if (!thumbnail && ogI && /\.(jpg|jpeg|png|webp)/i.test(ogI)) thumbnail = ogI
    if (!thumbnail && images.length) thumbnail = images[0]
    const tm = html.match(/"(?:publish_time|creation_time)"\s*:\s*(\d{10})/)
    const created = tm ? new Date(parseInt(tm[1], 10) * 1000).toISOString() : ''
    const vm = html.match(/"video_view_count"\s*:\s*(\d+)/) || html.match(/"play_count"\s*:\s*(\d+)/) || html.match(/\bviewCount\s*:\s*"([\d.,]+[KMB]?)"/)
    let views = 0
    if (vm) {
      const raw = vm[1].replace(/,/g, '')
      const mult = /K$/i.test(raw) ? 1e3 : /M$/i.test(raw) ? 1e6 : /B$/i.test(raw) ? 1e9 : 1
      views = Math.round(parseFloat(raw) * mult) || 0
    }
    if (!views) {
      const mv = ogTitle.match(/([\d.,]+)\s*(rb|jt|ribu|juta|K|M)?\s*(?:tayangan|views|penonton)/i)
      if (mv) views = angka(mv[1], mv[2])
    }
    const cm = html.match(/"total_comment_count"\s*:\s*(\d+)/)
    const rm = html.match(/"reaction_count"\s*:\s*\{\s*"count"\s*:\s*(\d+)/) || html.match(/"likers"\s*:\s*\{\s*"count"\s*:\s*(\d+)/)
    let reactions = rm ? parseInt(rm[1], 10) : 0
    if (!reactions) {
      const mr = ogTitle.match(/([\d.,]+)\s*(rb|jt|ribu|juta|K|M)?\s*(?:tanggapan|reactions|suka|likes)/i)
      if (mr) reactions = angka(mr[1], mr[2])
    }

    return { videos, images, title, caption, author, thumbnail, duration, created, views, reactions, comments: cm ? parseInt(cm[1], 10) : 0 }
  }

  try {
    if (!url || !/(?:facebook\.com|fb\.watch|fb\.com)/i.test(url)) {
      throw new Error('Link bukan URL Facebook yang valid.')
    }

    const awal = await ambil(url)
    let canonical = awal.fin || url
    try {
      const cu = new URL(canonical)
      for (const p of ['mibextid', 'fbclid', '__cft__', '__tn__', '_rdc', '_rdr', 'ref', 'refsrc', '__xts__']) cu.searchParams.delete(p)
      canonical = cu.toString()
    } catch {}

    const basis = /facebook\.com/i.test(canonical) && !/login\.php|checkpoint/i.test(canonical) ? canonical : url
    const videoId = basis.match(/[?&]v=(\d+)/)?.[1] || basis.match(/\/videos\/(?:[^/]+\/)?(\d+)/)?.[1] || null
    const reelId = basis.match(/\/reel\/(\d+)/)?.[1] || null
    const postId = basis.match(/story_fbid=([A-Za-z0-9]+)/)?.[1] || basis.match(/\/(?:posts|permalink)\/([A-Za-z0-9]+)/)?.[1] || basis.match(/[?&]fbid=(\d+)/)?.[1] || null

    const kandidat = []
    const tambah = (u, mob = false) => { if (u && !kandidat.some((k) => k.u === u)) kandidat.push({ u, mob }) }
    if (videoId) tambah(`https://www.facebook.com/watch/?v=${videoId}`)
    if (reelId) {
      tambah(`https://www.facebook.com/reel/${reelId}`)
      tambah(`https://m.facebook.com/watch/?v=${reelId}&_rdr`, true)
    }
    if (/facebook\.com/i.test(basis)) {
      const ww = new URL(basis); ww.hostname = 'www.facebook.com'; tambah(ww.toString())
      const ns = new URL(ww.toString()); ns.searchParams.set('_fb_noscript', '1'); tambah(ns.toString())
      const mm = new URL(basis); mm.hostname = 'm.facebook.com'; tambah(mm.toString(), true)
      const mb = new URL(basis); mb.hostname = 'mbasic.facebook.com'; tambah(mb.toString(), true)
    }
    if (!kandidat.length) throw new Error('Link tidak bisa diparse, coba gunakan link langsung dari tombol share Facebook.')

    const cache = { [url]: awal }
    let hasil = null
    let finPilihan = canonical
    for (const k of kandidat) {
      let r = cache[k.u]
      if (!r) { try { r = await ambil(k.u, k.mob) } catch { continue } }
      if (kenaWall(r)) continue
      const h = ekstrak(r.html, r.fin, videoId || reelId)
      if (h.videos.length || h.images.length) { hasil = h; finPilihan = r.fin; break }
    }
    if (!hasil) throw new Error('Media tidak ditemukan — kemungkinan post private, terhapus, atau terkena login wall.')

    const type = hasil.videos.length ? 'video' : (hasil.images.length > 1 ? 'album' : 'image')
    const data = { type, source_url: url, canonical_url: finPilihan, id: videoId || reelId || postId || null }
    if (hasil.title) data.title = hasil.title
    if (hasil.caption) data.caption = hasil.caption
    if (hasil.author) data.author = hasil.author
    if (hasil.thumbnail) data.thumbnail = hasil.thumbnail
    if (hasil.duration) data.duration_seconds = hasil.duration
    if (hasil.created) data.created_at = hasil.created
    if (hasil.views) data.views = hasil.views
    if (hasil.reactions) data.reactions = hasil.reactions
    if (hasil.comments) data.comments = hasil.comments
    if (type === 'video') data.videos = hasil.videos
    else data.images = hasil.images
    baseRes.data = data
    return baseRes
  } catch (error) {
    return { ...baseRes, status: false, error: error.message }
  }
}

export { JHFBDL as JHFBDown }
export default JHFBDL
