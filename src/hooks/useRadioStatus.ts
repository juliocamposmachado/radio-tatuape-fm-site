import { useEffect, useState } from 'react';
import { RADIO_STATUS_URL } from '@/data/site';
import { normalizeSongTitle, parseSong, identifyTrack } from '@/utils/songTitle';
import type { TrackInfo } from '@/utils/songTitle';

export interface RadioMetadata {
  online: boolean;
  currentSong: string;
  nextSong: string;
  proximas?: string[];
  listeners: number;
  bitrate: number;
  peakListeners: number;
  history: string[];
  updatedAt: number;
}

export interface SongInfo {
  artist: string;
  title: string;
}

export { parseSong, identifyTrack };
export type { TrackInfo };

/**
 * A "now playing" snapshot — all fields are atomic and belong to the same
 * track version. The frontend never mixes data from different tracks.
 */
export interface NowPlayingSnapshot {
  trackId: string;        // unique version ID for this detection cycle
  artist: string;
  title: string;
  cover: string | null;
  coverSource: 'itunes' | 'fallback' | 'none';
  confidence: number;     // 0-100
  rawSong: string;
  updatedAt: number;
}

// 2,5s (antes 5s, Julio 2026-12-22 "as artes ficam depois que troca
// de musica"): resposta tem ~1,5 KB e cache de 10s na API protege a
// VM; custo ~0,6 KB/s por ouvinte vs 16 KB/s do stream (~4%).
// Aba oculta não polla; leitura em voo não empilha outra.
const POLL_INTERVAL = 2500;
const ART_CACHE: Record<string, string> = {};
const ART_FETCHING: Record<string, Promise<string | null>> = {};

const EMPTY: RadioMetadata = {
  online: false,
  currentSong: '',
  nextSong: '',
  listeners: 0,
  bitrate: 0,
  peakListeners: 0,
  history: [],
  updatedAt: 0,
};

// ─── Album art resolution (v2, 2026-12-14) ─────────────────────────────
//
// The old resolver took the first iTunes US result blindly (limit=1).
// Measured against the station's real repertoire that produced wrong
// covers (KoRn → Bucky Covington) and misses (Chicago; every Juliette
// Psicose track, which has no iTunes presence). v2:
//   1. Juliette Psicose tracks use her own artwork (public/juliette-cover.jpg)
//   2. Searches the BR store first, then the US store, 5 results each
//   3. Accepts a result only when artist AND title actually match
//      (accent/punctuation-insensitive), best score wins
//   4. Retries with a cleaned title (parentheticals / feat. stripped)
// Test of this logic vs the old one on 25 real tracks: 21 correct /
// 1 wrong / 3 missing → 24 correct / 0 wrong / 1 missing (the SFA
// commercial, which correctly falls back to the station disc).

const JULIETTE_COVER = import.meta.env.BASE_URL + 'juliette-cover.jpg';

function normalizeForMatch(s: string): string {
  return (s || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchScore(want: string, got: string): number {
  const w = normalizeForMatch(want);
  const g = normalizeForMatch(got);
  if (!w || !g) return 0;
  if (w === g) return 3;
  if (w.includes(g) || g.includes(w)) return 2;
  const tw = new Set(w.split(' '));
  const tg = new Set(g.split(' '));
  const hits = [...tw].filter((t) => tg.has(t)).length;
  return tw.size > 0 && hits / tw.size >= 0.5 ? 1 : 0;
}

function cleanTitleForSearch(t: string): string {
  return (t || '')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\b(feat\.?|ft\.?|featuring)\b.*$/i, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

interface ItunesResult {
  artistName?: string;
  trackName?: string;
  artworkUrl100?: string;
}

async function searchStore(term: string, country: string | null): Promise<ItunesResult[]> {
  const params = new URLSearchParams({
    term,
    media: 'music',
    entity: 'song',
    limit: '5',
  });
  if (country) params.set('country', country);
  try {
    const r = await fetch(`https://itunes.apple.com/search?${params.toString()}`);
    if (!r.ok) return [];
    const data = await r.json();
    return Array.isArray(data?.results) ? data.results : [];
  } catch {
    return [];
  }
}

async function resolveAlbumArt(artist: string, title: string): Promise<string | null> {
  if (normalizeForMatch(artist).includes('juliette') || normalizeForMatch(title).includes('juliette')) {
    return JULIETTE_COVER;
  }
  // 1) Capa da nossa casa: arte embutida no arquivo / miniatura do
  // clipe exato, servida pela VM (Julio 2026-12-22). 2) iTunes.
  try {
    const casa = `${RADIO_STATUS_URL}/capa?a=${encodeURIComponent(artist)}&t=${encodeURIComponent(title)}`;
    const r = await fetch(casa, { method: 'GET' });
    if (r.ok) return casa;
  } catch { /* segue pro iTunes */ }

  const attempts: Array<{ term: string; country: string | null }> = [];
  for (const country of ['BR', null] as Array<string | null>) {
    attempts.push({ term: `${artist} ${title}`.trim(), country });
  }
  const cleaned = cleanTitleForSearch(title);
  if (cleaned && cleaned !== title) {
    for (const country of ['BR', null] as Array<string | null>) {
      attempts.push({ term: `${artist} ${cleaned}`.trim(), country });
    }
  }

  let best: { score: number; url: string } | null = null;
  // Buscas em paralelo (antes sequenciais: até 4 idas ao iTunes, a capa
  // chegava quase no fim da música — Julio 2026-12-22 18:14).
  const allResults = await Promise.all(
    attempts.filter((a) => a.term).map((a) => searchStore(a.term, a.country)),
  );
  for (const results of allResults) {
    for (const r of results) {
      if (!r.artworkUrl100) continue;
      const sa = matchScore(artist, r.artistName || '');
      const st = matchScore(cleaned || title, cleanTitleForSearch(r.trackName || '') || (r.trackName || ''));
      if (sa >= 2 && st >= 2) {
        const score = sa + st;
        if (!best || score > best.score) {
          best = { score, url: r.artworkUrl100.replace('100x100', '300x300') };
        }
      }
    }
  }
  return best ? best.url : null;
}

/** Fetch album art via iTunes Search API (public, no key, CORS-friendly). Cached in-memory. */
export function fetchAlbumArt(artist: string, title: string): Promise<string | null> {
  const key = `${artist}::${title}`;
  if (key in ART_CACHE) return Promise.resolve(ART_CACHE[key] || null);
  if (key in ART_FETCHING) return ART_FETCHING[key].then((u) => u);

  if (!`${artist} ${title}`.trim()) return Promise.resolve(null);

  ART_FETCHING[key] = resolveAlbumArt(artist, title)
    .then((url) => {
      ART_CACHE[key] = url || '';
      delete ART_FETCHING[key];
      return url;
    })
    .catch(() => {
      ART_CACHE[key] = '';
      delete ART_FETCHING[key];
      return null;
    });

  return ART_FETCHING[key];
}

// ─── Estado compartilhado (2026-12-22) ────────────────────────────────
// Antes cada componente chamava useRadioStatus() com polling e estado
// próprios: título trocava num componente e a capa chegava segundos
// depois em outro — capa da música anterior na música nova (vídeo do
// Julio no Philips, Roxette com capa do Lulu Santos). Agora há UM
// polling e UM snapshot pra página inteira: capa e título nascem juntos
// e a capa antiga some no instante da troca.

interface SharedState {
  metadata: RadioMetadata;
  loading: boolean;
  error: boolean;
  nowPlaying: NowPlayingSnapshot;
}

const EMPTY_NOW: NowPlayingSnapshot = {
  trackId: '', artist: '', title: '', cover: null,
  coverSource: 'none', confidence: 0, rawSong: '', updatedAt: 0,
};

let shared: SharedState = { metadata: EMPTY, loading: true, error: false, nowPlaying: EMPTY_NOW };
const listeners = new Set<() => void>();
let pollStarted = false;
let pollInFlight = false;
const PRELOADED_IMG = new Set<string>();

// Pré-carga da capa das próximas faixas (API estima as próximas 3 da
// grade): quando a troca acontece, a capa já está resolvida e com a
// imagem no cache do navegador — título e capa entram no mesmo
// instante, sem os ~1-4s de busca iTunes depois da troca.
function preloadNextArt(data: RadioMetadata) {
  const futuras = [data.nextSong, ...(data.proximas || [])].filter(Boolean).slice(0, 3);
  for (const raw of futuras) {
    const t = identifyTrack(raw);
    if (!t.artist || !t.title) continue;
    fetchAlbumArt(t.artist, t.title).then((url) => {
      if (url && !PRELOADED_IMG.has(url)) {
        PRELOADED_IMG.add(url);
        const img = new Image();
        img.src = url;
      }
    });
  }
}
let prevSong = '';
let localHistory: string[] = [];
let trackVersion = 0;

function emit(patch: Partial<SharedState>) {
  shared = { ...shared, ...patch };
  listeners.forEach((l) => l());
}

async function pollOnce() {
  if (pollInFlight) return;
  if (typeof document !== 'undefined' && document.hidden && shared.metadata.updatedAt) return;
  pollInFlight = true;
  try {
    const resp = await fetch(RADIO_STATUS_URL);
    if (!resp.ok) throw new Error('fetch failed');
    const data: RadioMetadata = await resp.json();
    if (!data.bitrate || data.bitrate < 16) data.bitrate = 128;
    if (data.nextSong && /<\/?[a-z][^>]*>/i.test(data.nextSong)) data.nextSong = '';
    data.currentSong = normalizeSongTitle(data.currentSong);
    data.nextSong = normalizeSongTitle(data.nextSong);
    data.proximas = (data.proximas || []).map(normalizeSongTitle).filter(Boolean);
    data.history = (data.history || []).map(normalizeSongTitle).filter(Boolean);
    if (data.online && data.currentSong && data.currentSong !== prevSong) {
      prevSong = data.currentSong;
      localHistory = [data.currentSong, ...localHistory.filter((x) => x !== data.currentSong)].slice(0, 20);
    }
    const localSet = new Set(localHistory);
    const merged = [...localHistory, ...data.history.filter((x) => !localSet.has(x))].slice(0, 20);
    data.history = merged.length > 0 ? merged : data.history;

    // Troca de faixa: snapshot novo SEM capa no mesmo instante —
    // nunca capa da anterior durante a nova.
    let nowPlaying = shared.nowPlaying;
    if (!data.online) {
      if (nowPlaying.trackId) nowPlaying = { ...EMPTY_NOW, updatedAt: Date.now() };
    } else if (data.currentSong && data.currentSong !== nowPlaying.rawSong) {
      const version = ++trackVersion;
      const track = identifyTrack(data.currentSong);
      const artist = track.artist || '';
      const title = track.title || '';
      // Capa pré-carregada entra JUNTO com o título, no mesmo snapshot.
      const cachedArt = artist && title ? ART_CACHE[`${artist}::${title}`] : undefined;
      nowPlaying = {
        trackId: `v${version}`, artist, title,
        cover: cachedArt || null,
        coverSource: cachedArt ? 'itunes' : cachedArt === '' ? 'fallback' : 'none',
        confidence: cachedArt ? 70 : artist && title ? 50 : 20,
        rawSong: data.currentSong, updatedAt: Date.now(),
      };
      if (artist && title && cachedArt === undefined) {
        fetchAlbumArt(artist, title).then((url) => {
          if (version !== trackVersion) return; // faixa já trocou: descarta
          if (shared.nowPlaying.trackId !== `v${version}`) return;
          emit({
            nowPlaying: {
              ...shared.nowPlaying,
              cover: url || null,
              coverSource: url ? 'itunes' : 'fallback',
              confidence: url ? 70 : 40,
              updatedAt: Date.now(),
            },
          });
        });
      }
    }
    emit({ metadata: data, loading: false, error: false, nowPlaying });
    preloadNextArt(data);
  } catch {
    emit({ error: true, loading: false });
  } finally {
    pollInFlight = false;
  }
}

function ensurePolling() {
  if (pollStarted) return;
  pollStarted = true;
  pollOnce();
  setInterval(pollOnce, POLL_INTERVAL);
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) pollOnce();
  });
}

export function useRadioStatus() {
  const [, force] = useState(0);
  useEffect(() => {
    ensurePolling();
    const l = () => force((n) => n + 1);
    listeners.add(l);
    return () => { listeners.delete(l); };
  }, []);
  return {
    metadata: shared.metadata,
    loading: shared.loading,
    error: shared.error,
    albumArt: shared.nowPlaying.cover,
    nowPlaying: shared.nowPlaying,
  };
}
