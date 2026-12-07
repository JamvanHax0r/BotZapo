/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * SPOTIFY.js — Scraper Spotify Searcher + Downloader by JAMVANHAX0R
 */

import puppeteer from 'puppeteer';

const axios = (await import('axios')).default;
const FormData = (await import('form-data')).default;
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const UADL = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Mobile Safari/537.36';
const SPOT_EMAIL = 'pentung@jhx.my.id';
const SPOT_PASS = 'Kintil@123!';

function deepFindByUriPrefix(obj, prefix, found = new Map(), depth = 0) {
  if (!obj || typeof obj !== 'object' || depth > 20) return found;
  if (typeof obj.uri === 'string' && obj.uri.startsWith(prefix) && obj.name) {
    if (!found.has(obj.uri)) found.set(obj.uri, obj);
  }
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val && typeof val === 'object') deepFindByUriPrefix(val, prefix, found, depth + 1);
  }
  return found;
}

function extractFromBodies(bodies, prefix) {
  const merged = new Map();
  for (const text of bodies) {
    try {
      const parsed = JSON.parse(text);
      deepFindByUriPrefix(parsed, prefix, merged);
    } catch (_) {}
  }
  return [...merged.values()];
}

function mapTrack(t) {
  const tryExtract = () => {
    if (Array.isArray(t.artists?.items)) return t.artists.items.map((a) => a.profile?.name || a.name).filter(Boolean);
    if (Array.isArray(t.artists)) return t.artists.map((a) => a.profile?.name || a.name).filter(Boolean);
    if (Array.isArray(t.firstArtist?.items)) return t.firstArtist.items.map((a) => a.profile?.name || a.name).filter(Boolean);
    if (t.artist?.name) return [t.artist.name];
    return [];
  };
  const artistsList = tryExtract();

  return {
    id: t.uri?.split(':')[2],
    uri: t.uri,
    name: t.name,
    artists: artistsList.join(', ') || undefined,
    album: t.albumOfTrack?.name || t.album?.name,
    duration_ms: t.duration?.totalMilliseconds || t.duration_ms,
    cover: t.albumOfTrack?.coverArt?.sources?.[0]?.url || t.album?.images?.[0]?.url,
    preview_url: t.previewUrl || t.preview_url || null,
    spotify_url: `https://open.spotify.com/track/${t.uri?.split(':')[2]}`
  };
}

export async function JHSpotSearch(query) {
  const baseRes = { status: true, author_skrep: 'JH a.k.a Dhika', kesayangan: 'Fiony Alveria♡', data: {} };
  let browser;

  try {
    browser = await puppeteer.launch({
      headless: 'new',
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage']
    });

    const page = await browser.newPage();
    await page.setUserAgent(UA);
    await page.setViewport({ width: 1366, height: 900 });

    const capturedBodies = [];
    page.on('response', async (res) => {
      try {
        const ct = res.headers()['content-type'] || '';
        if (ct.includes('application/json')) {
          const text = await res.text();
          if (text && text.length < 3000000) capturedBodies.push(text);
        }
      } catch (_) {}
    });

    const searchUrl = `https://open.spotify.com/search/${encodeURIComponent(query)}`;
    await page.goto(searchUrl, { waitUntil: 'networkidle2', timeout: 45000 });
    await new Promise((r) => setTimeout(r, 2000));

    if (capturedBodies.length === 0) {
      throw new Error('Gagal menangkap response JSON dari server Spotify.');
    }

    const tracks = extractFromBodies(capturedBodies, 'spotify:track:').map(mapTrack);

    if (!tracks.length) {
      throw new Error('Tidak ditemukan hasil lagu untuk query tersebut.');
    }

    baseRes.data = { tracks: tracks.slice(0, 5) };
    return baseRes;

  } catch (error) {
    return { ...baseRes, status: false, error: error.message };
  } finally {
    if (browser) await browser.close().catch(() => {});
  }
}

const jar = new Map();

const saveCookies = (res) => {
  const sc = res.headers?.['set-cookie'];
  if (!sc) return;
  (Array.isArray(sc) ? sc : [sc]).forEach(c => {
    const pair = c.split(';')[0];
    const i = pair.indexOf('=');
    if (i > -1) jar.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
  });
};

const cookieHeader = () => [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');

const hasAuth = () => [...jar.keys()].some(k => k.startsWith('wordpress_logged_in_'));

async function spotLogin() {
  jar.clear();

  try {
    const initRes = await axios.get('https://spotidown.net/en/login/', {
      headers: {
        'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'user-agent': UADL,
      },
      validateStatus: () => true,
    });
    saveCookies(initRes);
  } catch (e) {}

  const res = await axios.post('https://spotidown.net/en/wp-json/wss/v1/login', { email: SPOT_EMAIL, password: SPOT_PASS }, {
    headers: {
      'accept': '*/*',
      'content-type': 'application/json',
      'origin': 'https://spotidown.net',
      'referer': 'https://spotidown.net/en/login/',
      'x-requested-with': 'XMLHttpRequest',
      'user-agent': UADL,
      cookie: cookieHeader() || undefined,
    },
    validateStatus: () => true,
  });

  saveCookies(res);
  if (!hasAuth()) throw new Error('Login Spotidown gagal, status ' + res.status);
  return res;
}

async function spotReq(config) {
  for (let i = 0; i < 2; i++) {
    if (!hasAuth()) await spotLogin();
    config.headers = { 'user-agent': UADL, cookie: cookieHeader(), ...config.headers };
    const res = await axios({ ...config, validateStatus: (s) => s < 500 });
    saveCookies(res);
    if (res.status !== 401) return res;
    await spotLogin();
  }
  throw new Error('Tetap 401 setelah re-login.');
}

export async function JHSDown(targetUrl) {
  const baseRes = { status: true, author_skrep: 'JH a.k.a Dhika', kesayangan: 'Fiony Alveria♡', data: {} };

  try {
    const spoHtml = await axios.get(targetUrl, { headers: { 'user-agent': UADL } });
    const titleMatch = spoHtml.data.match(/<title>(.*?)<\/title>/i)?.[1] || 'Spotify Track';
    const cleanTitle = titleMatch.split(' | ')[0].replace(/\s+-\s+(song and lyrics by|song, lyrics, and music video by|music video by)\s+/i, ' - ').trim();
    const idx = cleanTitle.indexOf(' - ');
    const song_name = (idx > -1 ? cleanTitle.slice(0, idx) : cleanTitle).trim();
    const artist = (idx > -1 ? cleanTitle.slice(idx + 3) : 'Unknown').trim();

    const form = new FormData();
    form.append('post_id', '2');
    form.append('form_id', '394636d');
    form.append('referer_title', 'Spotify Downloader – Convert Spotify to MP3 Free | SpotiDown');
    form.append('queried_id', '2');
    form.append('form_fields[music_url]', targetUrl);
    form.append('action', 'elementor_pro_forms_send_form');
    form.append('referrer', 'https://spotidown.net/en/');

    const req1 = await spotReq({
      method: 'post',
      url: 'https://spotidown.net/en/wp-admin/admin-ajax.php',
      data: form,
      headers: {
        'accept': 'application/json, text/javascript, */*; q=0.01',
        'x-requested-with': 'XMLHttpRequest',
        'referer': 'https://spotidown.net/en/',
        ...form.getHeaders(),
      },
    });
    if (req1.status !== 200) throw new Error('Submit form Spotidown gagal, status ' + req1.status);

    const step2Encoded = Buffer.from(JSON.stringify({ song_name, artist, link: targetUrl })).toString('base64');

    const req2 = await spotReq({
      method: 'get',
      url: `https://spotidown.net/en/wp-admin/admin-ajax.php?action=check_download_status&data=${encodeURIComponent(step2Encoded)}`,
      headers: {
        'accept': '*/*',
        'x-requested-with': 'XMLHttpRequest',
        'referer': 'https://spotidown.net/en/downloads/',
      },
    });
    if (!req2.data?.success || !req2.data?.data?.download_id) throw new Error('Gagal inisiasi download ID Spotidown.');

    const downloadId = req2.data.data.download_id;
    let finalData = null;

    for (let attempts = 0; attempts < 10; attempts++) {
      await new Promise((r) => setTimeout(r, 2000));
      const req3 = await spotReq({
        method: 'get',
        url: `https://spotidown.net/en/wp-admin/admin-ajax.php?action=get_download_status&download_id=${downloadId}`,
        headers: {
          'accept': '*/*',
          'x-requested-with': 'XMLHttpRequest',
          'referer': 'https://spotidown.net/en/downloads/',
        },
      });
      if (req3.data?.success && req3.data?.data?.status === 'ready') {
        finalData = req3.data.data;
        break;
      }
    }

    if (!finalData) throw new Error('Timeout saat menunggu status download.');

    baseRes.data = {
      ...finalData,
      title: finalData.title || `${song_name} - ${artist}`,
      session_cookie: cookieHeader(),
    };
    return baseRes;

  } catch (error) {
    return { ...baseRes, status: false, error: error.response?.data?.message || error.message };
  }
}
