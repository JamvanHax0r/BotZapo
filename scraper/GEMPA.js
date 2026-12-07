/**
 * © JamvanHax0r — Fiony Bot
 * Hapus credit gak bikin u jago dumbass. 
 * Hargai sebagaimana u mau dihargai.
 * GEMPA.js — Info Gempa Scraper
 */
import axios from 'axios'

const GEMPA_URL = 'https://data.bmkg.go.id/DataMKG/TEWS/autogempa.json'
const SHAKEMAP_BASE = 'https://static.bmkg.go.id/'

export async function JHGEMPA() {
  try {
    const { data: response } = await axios.get(GEMPA_URL, {
      timeout: 20000,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'FionyBot-Gempa'
      }
    })

    const gempa = response?.Infogempa?.gempa

    if (!gempa) {
      throw new Error('Data gempa tidak ditemukan dari BMKG.')
    }

    const shakemap = String(gempa.Shakemap || '').trim()
    const imageUrl = shakemap
      ? new URL(shakemap.replace(/^\/+/, ''), SHAKEMAP_BASE).toString()
      : ''

    return {
      status: true,
      source: 'BMKG',
      data: {
        tanggal: gempa.Tanggal || '',
        jam: gempa.Jam || '',
        datetime: gempa.DateTime || '',
        magnitude: gempa.Magnitude || '',
        kedalaman: gempa.Kedalaman || '',
        lintang: gempa.Lintang || '',
        bujur: gempa.Bujur || '',
        lokasi: gempa.Wilayah || '',
        potensi: gempa.Potensi || '',
        dirasakan: gempa.Dirasakan || '',
        shakemap: shakemap,
        imageUrl: imageUrl
      }
    }
  } catch (error) {
    return {
      status: false,
      error: String(error.response?.data?.message || error.message || 'Gagal mengambil data gempa dari BMKG.')
    }
  }
}
