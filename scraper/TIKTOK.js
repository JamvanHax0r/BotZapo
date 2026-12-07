/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass.
 * Hargai sebagaimana u mau dihargai.
 * TIKTOK.js — TikTok Multi-Strategy Scraper
 */
export async function JHTTDL(urlInput = '') {
  const baseRes = { status: true, author_skrep: 'JH a.k.a Dhika', kesayangan: 'Fiony Alveria♡', data: {} }

  const pick = (...vals) => {
    for (let i = 0; i < vals.length; i++) {
      const v = vals[i]
      if (v !== undefined ? (v !== null ? (v !== '' ? true : (v === 0 ? true : (v === false ? true : false))) : false) : false) return v
    }
    return ''
  }

  const isHttp = (u) => typeof u === 'string' && /^https?:\/\//i.test(u.trim())

  const hasPlayableMedia = (media) => {
    if (!media || media.type === 'unknown') return false
    if (media.type === 'slideshow') return Array.isArray(media.images) && media.images.some(isHttp)
    if (media.type === 'video') return isHttp(media.videoBest) || isHttp(media.videoNoWm) || isHttp(media.videoWm)
    return false
  }

  let targetUrl = ''
  const matchUrl = String(urlInput || '').match(/https?:\/\/[^\s]+/i)
  if (matchUrl !== null) targetUrl = matchUrl[0]

  const pipe = String.fromCharCode(124)
  const TIKWM_API = 'https://www.tikwm.com/api/'

  const dUa = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36'
  const iUa = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
  const aUa = 'Mozilla/5.0 (Linux; Android 13; SM-G981B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36'
  const appUa = 'com.zhiliaoapp.musically/2023509030 (Linux; U; Android 13; en_US; SM-G981B; Build/TP1A.220624.014; Cronet/TTNetVersion:b9a3a4c2_20240116)'

  const randDigits = (n) => {
    let s = ''
    for (let i = 0; i < n; i++) s += String(Math.floor(Math.random() * 10))
    return s
  }
  const DEVICE_ID = randDigits(19)
  const INSTALL_ID = randDigits(19)

  const jantungBase = {
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
    'Cache-Control': 'no-cache',
    'Pragma': 'no-cache',
    'Sec-Ch-Ua': '"Chromium";v="124", "Google Chrome";v="124", "Not-A.Brand";v="99"',
    'Sec-Ch-Ua-Mobile': '?0',
    'Sec-Ch-Ua-Platform': '"Windows"',
    'Sec-Fetch-Dest': 'document',
    'Sec-Fetch-Mode': 'navigate',
    'Sec-Fetch-Site': 'none',
    'Sec-Fetch-User': '?1',
    'Upgrade-Insecure-Requests': '1'
  }

  const pageHeaders = (uaStr) => {
    const h = { 'User-Agent': uaStr }
    const keys = Object.keys(jantungBase)
    for (let i = 0; i < keys.length; i++) h[keys[i]] = jantungBase[keys[i]]
    return h
  }

  const numOrNull = (v) => {
    if (v !== undefined ? (v !== null ? true : false) : false) {
      const parsed = Number(v)
      if (Number.isFinite(parsed)) return parsed
    }
    return 0
  }

  const getCookies = (resp) => {
    let cStr = ''
    if (resp !== undefined ? (resp !== null ? true : false) : false) {
      if (resp.headers !== undefined ? (resp.headers !== null ? true : false) : false) {
        if (resp.headers.getSetCookie !== undefined ? (typeof resp.headers.getSetCookie === 'function' ? true : false) : false) {
          const cArr = resp.headers.getSetCookie()
          for (let c = 0; c < cArr.length; c++) {
            const p = cArr[c].split(';')[0]
            cStr = cStr !== '' ? cStr + '; ' + p : p
          }
        }
      }
    }
    return cStr
  }

  const fetchRetry = async (u, h, tMs, maxRetries, isPost = false, bodyStr = null) => {
    let lastErr = null
    let res = null
    let isHit = false
    let at = 0

    while (isHit === false ? (at <= maxRetries ? true : false) : false) {
      try {
        const ctrl = new AbortController()
        const to = setTimeout(() => ctrl.abort(), tMs)

        const fetchOpts = { headers: h, redirect: 'follow', signal: ctrl.signal }
        if (isPost) {
          fetchOpts.method = 'POST'
          if (bodyStr !== null) fetchOpts.body = bodyStr
        }

        const fReq = await fetch(u, fetchOpts)
        clearTimeout(to)

        if (fReq.status === 429 ? true : (fReq.status >= 500 ? true : false)) {
          throw new Error(`HTTP ${fReq.status}`)
        }
        res = fReq
        isHit = true
      } catch (err) {
        lastErr = err
        at++
        if (at <= maxRetries) {
          await new Promise(r => setTimeout(r, 2000))
        }
      }
    }
    if (isHit === false) throw lastErr
    return res
  }

  const extractVideoId = (uStr) => {
    const s = String(uStr)
    const mTypeRe = new RegExp('/(?:video' + pipe + 'photo' + pipe + 'embed/v2)/(\\d{5,25})')
    let m = s.match(mTypeRe)
    if (m === null) {
      const genRe = new RegExp('/(\\d{15,25})(?:[/?#]' + pipe + '$)')
      m = s.match(genRe)
    }
    return m !== null ? m[1] : ''
  }

  const resolveVideoId = async (iUrl) => {
    const d = extractVideoId(iUrl)
    if (d !== '') return d
    try {
      const rx = await fetchRetry(iUrl, pageHeaders(iUa), 20000, 0)
      const rUrl = pick(rx.url, iUrl)
      return extractVideoId(rUrl)
    } catch {
      return ''
    }
  }

  const extractScriptJson = (html, id) => {
    const re = new RegExp('<script[^>]+id=["\']' + id + '["\'][^>]*>([\\s\\S]*?)</script>', 'i')
    const m = html.match(re)
    if (m === null ? true : (m[1] === undefined ? true : false)) return null
    try { return JSON.parse(m[1]) } catch { return null }
  }

  const extractJsonFromHtml = (html) => {
    const u = extractScriptJson(html, '__UNIVERSAL_DATA_FOR_REHYDRATION__')
    if (u !== null) return { type: 'universal', data: u }
    const s = extractScriptJson(html, 'SIGI_STATE')
    if (s !== null) return { type: 'sigi', data: s }
    return null
  }

  const normalizeVideo = (v) => {
    const isObj = typeof v === 'object' ? (v !== null ? true : false) : false
    if (isObj === false) return {}
    const bi = pick(v.bitrateInfo, v.bitrate_info, null)
    const fBi = Array.isArray(bi) ? bi : null

    let fDur = pick(v.duration, null)
    if (fDur === null) {
      const msDur = pick(v.duration_ms, null)
      if (msDur !== null) fDur = Math.round(msDur / 1000)
    }

    return {
      playAddr: pick(v.playAddr, v.play_addr, null),
      downloadAddr: pick(v.downloadAddr, v.download_addr, null),
      bitrateInfo: fBi,
      cover: pick(v.cover, v.cover_url, null),
      originCover: pick(v.originCover, v.origin_cover, v.cover, null),
      duration: fDur,
      width: pick(v.width, null),
      height: pick(v.height, null),
      ratio: pick(v.ratio, null)
    }
  }

  const pickUrl = (obj) => {
    if (obj === null ? true : (obj === undefined ? true : false)) return null
    if (typeof obj === 'string') return isHttp(obj) ? obj.trim() : null
    const list = pick(obj.url_list, obj.urlList, obj.UrlList, obj.URLList, [])
    if (Array.isArray(list) ? (list.length > 0 ? true : false) : false) {
      const extWebpRe = new RegExp('\\.webp(\\?' + pipe + '$)', 'i')
      for (let i = 0; i < list.length; i++) {
        const u = list[i]
        if (isHttp(u) && extWebpRe.test(u) === false) return u.trim()
      }
      for (let i = 0; i < list.length; i++) {
        if (isHttp(list[i])) return list[i].trim()
      }
    }
    return null
  }

  const bestBitratePlayAddr = (video) => {
    const bi = video !== null ? video.bitrateInfo : null
    if (Array.isArray(bi) ? (bi.length > 0 ? true : false) : false) {
      const cp = []
      for (let i = 0; i < bi.length; i++) cp.push(bi[i])
      cp.sort((a, b) => Number(pick(b.Bitrate, b.bitrate, 0)) - Number(pick(a.Bitrate, a.bitrate, 0)))
      for (let i = 0; i < cp.length; i++) {
        const best = cp[i]
        if (!best) continue
        const candidate = pickUrl(best.PlayAddr) || pickUrl(best.play_addr) || pickUrl(best.playAddr)
        if (candidate) return candidate
      }
    }
    return null
  }

  const findItemStruct = (node, pId, mDepth) => {
    let fallback = null
    const isItem = (n) => {
      const v = n.video
      if (typeof v === 'object' ? (v !== null ? true : false) : false) {
        const hasAddr = pick(v.playAddr, v.play_addr, v.downloadAddr, v.download_addr, null) !== null ? true : (Array.isArray(v.bitrateInfo) ? (v.bitrateInfo.length > 0 ? true : false) : (Array.isArray(v.bitrate_info) ? (v.bitrate_info.length > 0 ? true : false) : false))
        if (hasAddr ? (pick(n.id, n.aweme_id, n.desc, null) !== null ? true : false) : false) return true
      }
      const iP = pick(n.imagePost, n.image_post, null)
      if (iP !== null) {
        if (Array.isArray(iP.images) ? (iP.images.length > 0 ? true : false) : false) {
          if (pick(n.id, n.desc, null) !== null) return true
        }
      }
      return false
    }

    const walk = (n, depth) => {
      if (typeof n !== 'object' ? true : (n === null ? true : (depth > pick(mDepth, 14) ? true : false))) return null
      if (Array.isArray(n)) {
        for (let i = 0; i < n.length; i++) {
          const r = walk(n[i], depth + 1)
          if (r !== null) return r
        }
        return null
      }
      if (isItem(n)) {
        const cId = String(pick(n.id, n.aweme_id, ''))
        if (pId !== null ? (cId === String(pId) ? true : false) : false) return n
        if (fallback === null) fallback = n
        if (pId === null) return n
      }
      const kArr = Object.keys(n)
      for (let i = 0; i < kArr.length; i++) {
        const r = walk(n[kArr[i]], depth + 1)
        if (r !== null) return r
      }
      return null
    }
    const finalW = walk(node, 0)
    return finalW !== null ? finalW : fallback
  }

  const itemFromUniversal = (json, vId) => {
    const sc = json !== null ? json.__DEFAULT_SCOPE__ : null
    if (sc === null ? true : (sc === undefined ? true : false)) return null

    const scopeKeys = ['webapp.video-detail', 'webapp.reflow.video.detail']
    for (let i = 0; i < scopeKeys.length; i++) {
      const vd = sc[scopeKeys[i]]
      if (vd !== undefined ? (vd !== null ? true : false) : false) {
        if (vd.statusCode !== undefined ? (vd.statusCode !== 0 ? true : false) : false) {
          const maybe = vd.itemInfo !== undefined ? (vd.itemInfo !== null ? (vd.itemInfo.itemStruct !== undefined ? vd.itemInfo.itemStruct : null) : null) : null
          if (maybe !== null) {
            if (pick(maybe.video, maybe.imagePost, maybe.image_post, null) !== null) return maybe
          }
          throw new Error(`TikTok error statusCode=${vd.statusCode} — web-gate unavailable`)
        }
      }
    }

    const paths = [
      ['webapp.video-detail', 'itemInfo', 'itemStruct'],
      ['webapp.reflow.video.detail', 'itemInfo', 'itemStruct'],
      ['webapp.reflow.video.detail', 'itemStruct'],
      ['webapp.video-detail', 'itemStruct'],
      ['webapp.reflow.video.detail', 'videoData', 'itemStruct'],
      ['webapp.reflow.video.detail', 'video', 'itemStruct'],
      ['webapp.reflow.video.detail', 'itemInfo', 'item']
    ]

    for (let p = 0; p < paths.length; p++) {
      let cur = sc
      const segArr = paths[p]
      for (let s = 0; s < segArr.length; s++) {
        cur = cur !== undefined ? (cur !== null ? cur[segArr[s]] : null) : null
      }
      if (typeof cur === 'object' ? (cur !== null ? true : false) : false) {
        if (pick(cur.video, cur.imagePost, cur.image_post, null) !== null) return cur
      }
    }

    for (let k = 0; k < scopeKeys.length; k++) {
      if (sc[scopeKeys[k]] !== undefined ? (sc[scopeKeys[k]] !== null ? true : false) : false) {
        const item = findItemStruct(sc[scopeKeys[k]], vId, 14)
        if (item !== null) return item
      }
    }

    const iFb = findItemStruct(sc, vId, 14)
    if (iFb !== null) return iFb
    return null
  }

  const itemFromSigi = (json, vId) => {
    const im = json !== null ? json.ItemModule : null
    if (im === null ? true : (im === undefined ? true : false)) return null
    if (vId !== '' ? (im[vId] !== undefined ? true : false) : false) return im[vId]
    const kArr = Object.keys(im)
    if (kArr.length > 0) return im[kArr[0]]
    return null
  }

  const buildMediaFromItem = (item, fUrl) => {
    const v = normalizeVideo(item.video !== undefined ? (item.video !== null ? item.video : {}) : {})
    const aRaw = pick(item.authorDetail, item.author_detail, item.author, {})
    let author = {}
    if (typeof item.author === 'string') {
      author = { uniqueId: item.author, nickname: item.author }
    } else {
      author = { uniqueId: pick(aRaw.uniqueId, aRaw.unique_id, aRaw.sec_uid, ''), nickname: pick(aRaw.nickname, '') }
    }

    const imgs = []
    const iP = pick(item.imagePost, item.image_post, null)
    if (iP !== null) {
      const iArr = Array.isArray(iP.images) ? iP.images : []
      const extWebpRe = new RegExp('\\.webp(\\?' + pipe + '$)', 'i')
      for (let i = 0; i < iArr.length; i++) {
        const im = iArr[i]
        const uList = pick(im.imageURL ? im.imageURL.urlList : null, im.image_url ? im.image_url.url_list : null, [])
        let selU = null
        for (let x = 0; x < uList.length; x++) {
          const xu = uList[x]
          if (isHttp(xu) && extWebpRe.test(xu) === false) { selU = xu.trim(); break }
        }
        if (selU === null && uList.length > 0 && isHttp(uList[0])) selU = uList[0].trim()
        if (selU !== null) imgs.push(selU)
      }
    }

    const st = pick(item.stats, item.statsV2, item.statistics, {})
    const noWmUrl = pickUrl(v.playAddr)
    const wmUrl = pickUrl(v.downloadAddr)
    const bestUrl = bestBitratePlayAddr(v) || noWmUrl

    const hasVid = isHttp(noWmUrl) || isHttp(bestUrl) || isHttp(wmUrl)
    const mus = item.music !== undefined ? (item.music !== null ? item.music : {}) : {}
    const musUrl = pickUrl(mus.playUrl) || pickUrl(mus.play_url)

    const dRawType = imgs.length > 0 ? 'slideshow' : (hasVid ? 'video' : 'unknown')
    const fId = String(pick(item.id, item.aweme_id, extractVideoId(fUrl), ''))

    let fCover = pick(v.originCover, v.cover, null)
    if (fCover === null ? (iP !== null ? true : false) : false) fCover = pick(iP.cover, iP.cover_url, null)

    return {
      source: 'web-json',
      type: dRawType,
      id: fId,
      url: fUrl,
      videoNoWm: noWmUrl,
      videoBest: bestUrl,
      videoWm: wmUrl,
      music: musUrl,
      musicMeta: item.music !== undefined ? (item.music !== null ? { title: pick(item.music.title, ''), author: pick(item.music.authorName, item.music.author_name, item.music.owner_handle, ''), duration: pick(item.music.duration, null) } : null) : null,
      cover: pickUrl(fCover),
      images: imgs,
      meta: {
        desc: pick(item.desc, iP !== null ? iP.title : null, ''),
        author: author,
        createTime: pick(item.createTime, item.create_time, null) !== null ? Number(pick(item.createTime, item.create_time, 0)) * 1000 : null,
        duration: pick(v.duration, null),
        region: pick(item.region, null),
        width: pick(v.width, null),
        height: pick(v.height, null),
        ratio: pick(v.ratio, null),
        stats: {
          play: numOrNull(pick(st.playCount, st.play_count, null)),
          like: numOrNull(pick(st.diggCount, st.digg_count, null)),
          comment: numOrNull(pick(st.commentCount, st.comment_count, null)),
          share: numOrNull(pick(st.shareCount, st.share_count, null)),
          save: numOrNull(pick(st.collectCount, st.collect_count, null))
        }
      }
    }
  }

  const buildMediaFromAweme = (d, srcUrl) => {
    const v = d.video !== undefined ? (d.video !== null ? d.video : {}) : {}
    const play = pickUrl(v.play_addr)
    const dl = pickUrl(v.download_addr)
    const cover = pickUrl(pick(v.cover, v.origin_cover, null))
    const musInfo = d.music !== undefined ? (d.music !== null ? d.music : null) : null
    const musicUrl = musInfo !== null ? pickUrl(musInfo.play_url) : null
    const st = d.statistics !== undefined ? (d.statistics !== null ? d.statistics : {}) : {}
    const author = d.author !== undefined ? (d.author !== null ? d.author : {}) : {}
    const imgs = []
    const dImgs = Array.isArray(d.images) ? d.images : []
    for (let i = 0; i < dImgs.length; i++) {
      const pu = pickUrl(dImgs[i])
      if (pu !== null) imgs.push(pu)
    }

    const dRawType = imgs.length > 0 ? 'slideshow' : ((isHttp(play) || isHttp(dl)) ? 'video' : 'unknown')

    let musMetaObj = null
    if (musInfo !== null) {
      musMetaObj = {
        title: pick(musInfo.title, ''),
        author: pick(musInfo.author, ''),
        duration: musInfo.duration !== undefined ? (musInfo.duration !== null ? Math.round(Number(musInfo.duration) / 1000) : null) : null
      }
    }

    return {
      source: 'appapi',
      type: dRawType,
      id: String(pick(d.aweme_id, '')),
      url: srcUrl,
      videoNoWm: play,
      videoBest: play || dl,
      videoWm: dl,
      music: musicUrl,
      musicMeta: musMetaObj,
      cover: cover,
      images: imgs,
      meta: {
        desc: pick(d.desc, ''),
        author: { uniqueId: pick(author.unique_id, ''), nickname: pick(author.nickname, '') },
        createTime: d.create_time !== undefined ? (d.create_time !== null ? Number(d.create_time) * 1000 : null) : null,
        duration: v.duration !== undefined ? (v.duration !== null ? Math.round(Number(v.duration) / 1000) : null) : null,
        region: pick(d.region, null),
        width: pick(v.width, null),
        height: pick(v.height, null),
        ratio: pick(v.ratio, null),
        stats: {
          play: numOrNull(st.play_count),
          like: numOrNull(st.digg_count),
          comment: numOrNull(st.comment_count),
          share: numOrNull(st.share_count),
          save: numOrNull(st.collect_count)
        }
      }
    }
  }

  const parseHtmlToMedia = (html, fUrl, vId) => {
    const jRes = extractJsonFromHtml(html)
    if (jRes !== null) {
      let item = null
      if (jRes.type === 'universal') item = itemFromUniversal(jRes.data, vId)
      else if (jRes.type === 'sigi') item = itemFromSigi(jRes.data, vId)
      if (item === null) item = findItemStruct(jRes.data, vId, 14)
      if (item !== null) {
        const media = buildMediaFromItem(item, fUrl)
        if (hasPlayableMedia(media)) return media
      }
    }
    return null
  }

  const strategyWeb = async (iUrl) => {
    const uaPool = [dUa, iUa, aUa]
    let lastErr = null

    for (let i = 0; i < uaPool.length; i++) {
      const ua = uaPool[i]
      try {
        const res = await fetchRetry(iUrl, pageHeaders(ua), 30000, 2)
        const fUrl = pick(res.url, iUrl)
        if (res.status === 403) throw new Error('HTTP 403 — TikTok block')
        if (res.status >= 400) throw new Error(`HTTP ${res.status}`)

        const html = await res.text()
        const botRe = new RegExp('captcha' + pipe + '\\.tiktok\\.com/verify' + pipe + 'Access Denied' + pipe + 'security check', 'i')
        if (html.length < 30000 ? botRe.test(html) : false) {
          lastErr = new Error('bot page/captcha')
          continue
        }

        const vId = extractVideoId(fUrl) !== '' ? extractVideoId(fUrl) : extractVideoId(iUrl)
        try {
          const media = parseHtmlToMedia(html, fUrl, vId)
          if (hasPlayableMedia(media)) {
            media.source = 'web-json'
            return { media: media, cookies: getCookies(res) }
          }
          lastErr = new Error('web-json: URL media kosong')
        } catch (e) {
          lastErr = e
        }
      } catch (err) {
        lastErr = err
      }
    }
    throw lastErr !== null ? lastErr : new Error('Semua UA Web gagal')
  }

  const strategyEmbed = async (iUrl) => {
    const vId = await resolveVideoId(iUrl)
    if (vId === '') throw new Error('embed: video id ga ketemu')
    const embedUrl = `https://www.tiktok.com/embed/v2/${vId}`
    let lastErr = null
    const eUaPool = [iUa, dUa]

    for (let i = 0; i < eUaPool.length; i++) {
      try {
        const res = await fetchRetry(embedUrl, pageHeaders(eUaPool[i]), 25000, 1)
        if (res.status >= 400) throw new Error(`HTTP ${res.status}`)
        const fUrl = pick(res.url, embedUrl)
        const html = await res.text()

        const media = parseHtmlToMedia(html, fUrl, vId)
        if (hasPlayableMedia(media)) {
          media.source = 'embed'
          return { media: media, cookies: getCookies(res) }
        }
        lastErr = new Error('embed: URL media kosong')
      } catch (e) {
        lastErr = e
      }
    }
    throw lastErr !== null ? lastErr : new Error('embed gagal')
  }

  const strategyAppApi = async (iUrl) => {
    const vId = await resolveVideoId(iUrl)
    if (vId === '') throw new Error('appapi: video id ga ketemu')
    const hosts = ['api16-normal-c-useast1a.tiktokv.com', 'api16-normal-c-useast2a.tiktokv.com', 'api22-normal-c-useast2a.tiktokv.com']

    const params = `aweme_id=${vId}&aid=1233&app_name=musical_ly&version_code=300903&device_platform=android&device_type=SM-G981B&os_version=13&device_id=${DEVICE_ID}&iid=${INSTALL_ID}&channel=googleplay&locale=en_US&timezone_name=Asia%2FJakarta&carrier_region=ID`
    let lastErr = null

    for (let i = 0; i < hosts.length; i++) {
      try {
        const aHead = { 'User-Agent': appUa, 'Accept': '*/*', 'Accept-Language': 'en-US' }
        const res = await fetchRetry(`https://${hosts[i]}/aweme/v1/aweme/detail/?${params}`, aHead, 15000, 0)
        if (res.status >= 400) throw new Error(`HTTP ${res.status}`)

        const j = await res.json().catch(() => null)
        if (j === null) throw new Error('appapi: respons bukan JSON')

        const jItem = Array.isArray(j.item_list) ? (j.item_list.length > 0 ? j.item_list[0] : null) : null
        const d = pick(j.aweme_detail, jItem, null)
        if (d === null ? true : (d.video === undefined ? true : (d.video === null ? true : false))) throw new Error('appapi: detail kosong')

        const media = buildMediaFromAweme(d, iUrl)
        if (!hasPlayableMedia(media)) throw new Error('appapi: URL media kosong')
        return { media: media, cookies: getCookies(res) }
      } catch (e) {
        lastErr = e
      }
    }
    throw lastErr !== null ? lastErr : new Error('appapi: semua host gagal')
  }

  const tikwmUrlFix = (u) => {
    if (u === undefined ? true : (u === null ? true : (u === '' ? true : false))) return null
    const s = String(u).trim()
    if (!s) return null
    const fixed = s.substring(0, 1) === '/' ? `https://www.tikwm.com${s}` : s
    return isHttp(fixed) ? fixed : null
  }

  const buildMediaFromTikwm = (data, iUrl) => {
    const imgs = []
    const dImgs = Array.isArray(data.images) ? data.images : []
    for (let i = 0; i < dImgs.length; i++) {
      const f = tikwmUrlFix(dImgs[i])
      if (f !== null) imgs.push(f)
    }
    const author = data.author !== undefined ? (data.author !== null ? data.author : {}) : {}
    const mi = data.music_info !== undefined ? (data.music_info !== null ? data.music_info : {}) : {}

    let mMeta = null
    if (pick(mi.title, mi.author, '') !== '') {
      mMeta = { title: pick(mi.title, ''), author: pick(mi.author, ''), duration: pick(mi.duration, null) }
    }

    const noWm = tikwmUrlFix(data.play)
    const best = tikwmUrlFix(data.hdplay) || noWm
    const wm = tikwmUrlFix(data.wmhdplay) || tikwmUrlFix(data.wmplay)

    return {
      source: 'tikwm',
      type: imgs.length > 0 ? 'slideshow' : ((isHttp(best) || isHttp(noWm) || isHttp(wm)) ? 'video' : 'unknown'),
      id: String(pick(data.id, extractVideoId(iUrl), '')),
      url: iUrl,
      videoNoWm: noWm,
      videoBest: best,
      videoWm: wm,
      music: tikwmUrlFix(data.music),
      musicMeta: mMeta,
      cover: tikwmUrlFix(data.cover) || tikwmUrlFix(data.origin_cover),
      images: imgs,
      meta: {
        desc: pick(data.title, ''),
        author: { uniqueId: pick(author.unique_id, ''), nickname: pick(author.nickname, '') },
        createTime: data.create_time !== undefined ? (data.create_time !== null ? Number(data.create_time) * 1000 : null) : null,
        duration: pick(data.duration, null),
        region: pick(data.region, null),
        width: null,
        height: null,
        ratio: null,
        stats: {
          play: numOrNull(data.play_count),
          like: numOrNull(data.digg_count),
          comment: numOrNull(data.comment_count),
          share: numOrNull(data.share_count),
          save: numOrNull(data.collect_count)
        }
      }
    }
  }

  const strategyTikwm = async (iUrl) => {
    const headTW = { 'User-Agent': dUa, 'Accept': 'application/json', 'Referer': 'https://www.tikwm.com/' }
    const pStr = `url=${encodeURIComponent(iUrl)}&hd=1`
    let data = null
    let isFatal = false
    let finalRes = null

    try {
      const rx = await fetchRetry(`${TIKWM_API}?${pStr}`, headTW, 30000, 0)
      const j = await rx.json().catch(() => null)
      finalRes = rx
      if (j !== null) {
        if (j.code === 0 ? (j.data !== undefined ? (j.data !== null ? true : false) : false) : false) {
          data = j.data
        } else if (j.code !== 0) {
          const eStr = pick(j.msg, `code=${j.code}`)
          const e = new Error(`tikwm: ${eStr}`)
          const fatalRe = new RegExp('not found' + pipe + 'private' + pipe + 'deleted', 'i')
          if (fatalRe.test(String(eStr))) isFatal = true
          throw e
        }
      }
    } catch (err) {
      if (isFatal) throw err
    }

    if (data === null) {
      const hPost = {}
      const keys = Object.keys(headTW)
      for (let i = 0; i < keys.length; i++) hPost[keys[i]] = headTW[keys[i]]
      hPost['Content-Type'] = 'application/x-www-form-urlencoded'

      const rP = await fetchRetry(TIKWM_API, hPost, 30000, 2, true, pStr)
      const j = await rP.json().catch(() => null)
      finalRes = rP

      if (j === null) throw new Error('tikwm: respons kosong')
      if (j.code !== 0 ? true : (j.data === undefined ? true : (j.data === null ? true : false))) {
        const eStr = pick(j.msg, `HTTP ${rP.status}`)
        const e = new Error(`tikwm: ${eStr}`)
        const fatalRe = new RegExp('not found' + pipe + 'private' + pipe + 'deleted', 'i')
        if (fatalRe.test(String(eStr))) isFatal = true
        throw e
      }
      data = j.data
    }

    const media = buildMediaFromTikwm(data, iUrl)
    if (!hasPlayableMedia(media) && !isHttp(media.music)) throw new Error('tikwm: respons filter kosong')
    return { media: media, cookies: getCookies(finalRes) }
  }

  try {
    if (targetUrl === '') throw new Error('URL TikTok kosong.')

    let finalMedia = null
    let finalCookies = ''
    let lastGagal = null

    const chain = [strategyWeb, strategyEmbed, strategyAppApi, strategyTikwm]
    for (let i = 0; i < chain.length; i++) {
      try {
        const res = await chain[i](targetUrl)
        if (hasPlayableMedia(res?.media)) {
          finalMedia = res.media
          finalCookies = res.cookies || ''
          break
        }
        lastGagal = new Error('URL media kosong')
      } catch (err) {
        lastGagal = err
      }
    }

    if (finalMedia === null) throw lastGagal !== null ? lastGagal : new Error('Semua strategi TikTok gagal.')

    const isTikwm = finalMedia.source === 'tikwm' ? true : false
    const dlHeaders = {
      'User-Agent': dUa,
      'Accept': '*/*',
      'Referer': isTikwm ? 'https://www.tikwm.com/' : 'https://www.tiktok.com/'
    }

    if (finalCookies !== '') dlHeaders['Cookie'] = finalCookies
    finalMedia.headersDownload = dlHeaders

    baseRes.data = finalMedia
    return baseRes
  } catch (error) {
    baseRes.status = false
    baseRes.error = pick(error.message, 'Unknown Error')
    baseRes.data = null
    return baseRes
  }
}

export { JHTTDL as JHTT }
export default JHTTDL
