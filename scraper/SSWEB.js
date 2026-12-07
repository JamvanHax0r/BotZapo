/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * SSWEB.js — Screenshot Web Scraper
 */

async function JHPikwy(targetUrl) {
  const axios = (await import('axios')).default;
  const baseRes = { status: true, author_skrep: 'JH a.k.a Dhika', kesayangan: 'Fiony Alveria♡', data: { author: '', title: '', media: [] } };

  const pick = (...vals) => {
    for (let i = 0; i < vals.length; i++) {
      if (vals[i] !== undefined ? (vals[i] !== null ? (vals[i] !== '' ? true : false) : false) : false) return vals[i];
    }
    return '';
  };

  if (!targetUrl) {
    return { ...baseRes, status: false, error: 'URL tidak valid' };
  }

  const jantung = {
    'Accept': '*/*',
    'Accept-Language': 'id-ID,id;q=0.9',
    'Priority': 'u=1, i',
    'Sec-Ch-Ua': '"Chromium";v="147", "Not.A/Brand";v="8"',
    'Sec-Ch-Ua-Mobile': '?1',
    'Sec-Ch-Ua-Platform': '"Android"',
    'Sec-Fetch-Dest': 'empty',
    'Sec-Fetch-Mode': 'cors',
    'Sec-Fetch-Site': 'same-site',
    'User-Agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    'Referer': 'https://pikwy.com/'
  };

  try {
    const encodeFirst = encodeURIComponent(targetUrl);
    const encodedUrl = encodeURIComponent(encodeFirst);
    const apiUrl = `https://api.pikwy.com/?tkn=125&d=3000&u=${encodedUrl}&fs=1&w=1280&h=1200&s=100&z=100&f=jpg&rt=jweb`;

    const { data: resData, status: resStatus } = await axios.get(apiUrl, { headers: jantung, validateStatus: () => true });

    if (resStatus >= 400 ? true : !resData) throw new Error(`API HTTP Error ${resStatus}`);

    const iurl = pick(resData.iurl, '');
    if (iurl === '') throw new Error(JSON.stringify(resData));

    let hostName = '';
    try {
        const urlObj = new URL(targetUrl);
        hostName = pick(urlObj.hostname, '');
    } catch(e) {}

    baseRes.data.author = pick(hostName, targetUrl);
    baseRes.data.title = pick(resData.ourl, targetUrl);
    
    baseRes.data.media.push({ type: 'image', url: iurl });

    const durl = pick(resData.durl, '');
    if (durl !== '') {
        baseRes.data.media.push({ type: 'direct', url: durl });
    }

    const curl = pick(resData.curl, '');
    if (curl !== '') {
        baseRes.data.media.push({ type: 'link', url: curl });
    }

    return baseRes;

  } catch (error) {
    baseRes.status = false;
    let errMsg = pick(error.message, 'Unknown Error');
    
    if (error.response ? (error.response.data ? true : false) : false) {
        errMsg = JSON.stringify(error.response.data);
    }
    
    baseRes.error = errMsg;
    baseRes.data = null;
    return baseRes;
  }
}

export { JHPikwy };
