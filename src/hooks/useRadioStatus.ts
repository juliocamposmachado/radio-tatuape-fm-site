import { useCallback, useEffect, useRef, useState } from 'react';
import { RADIO_STATUS_URL } from '@/data/site';
import { normalizeSongTitle, parseSong, identifyTrack } from '@/utils/songTitle';
import type { TrackInfo } from '@/utils/songTitle';

export interface RadioMetadata {
  online: boolean;
  currentSong: string;
  nextSong: string;
  listeners: number;
  bitrate: number;
  peakListeners: number;
  history: string[];
  updatedAt: number;
  // Janela de 7 músicas (Julio, 2026-12-20): 3 anteriores + atual +
  // 3 próximas ≈ 18–21 min de folga sem nova chamada.
  anteriores?: string[];
  proximas?: string[];
  duracao_s?: number;
  termina_em_s?: number;
  proxima_chamada_em_s?: number;
  ja_foi_perguntado?: boolean;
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

const POLL_INTERVAL = 15000; // sem pressa: faixa muda em minutos, 4 chamadas/min bastam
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

// Capas lembradas neste navegador (Julio, 2026-12-20 — sem pressa):
// faixa que já teve capa resolvida não pede de novo ao iTunes.
const CAPA_CACHE_KEY = 'tatuape-capas-v1';

function capaLembrada(artist: string, title: string): string | null {
  try {
    const raw = window.localStorage.getItem(CAPA_CACHE_KEY);
    if (!raw) return null;
    const dados = JSON.parse(raw) as Record<string, string>;
    return dados[`${artist}|${title}`.toLowerCase()] ?? null;
  } catch {
    return null;
  }
}

function lembrarCapa(artist: string, title: string, url: string): void {
  try {
    const raw = window.localStorage.getItem(CAPA_CACHE_KEY);
    const dados = raw ? (JSON.parse(raw) as Record<string, string>) : {};
    dados[`${artist}|${title}`.toLowerCase()] = url;
    window.localStorage.setItem(CAPA_CACHE_KEY, JSON.stringify(dados));
  } catch {
    /* sem persistência: segue buscando na próxima */
  }
}

async function resolveAlbumArt(artist: string, title: string): Promise<string | null> {
  if (normalizeForMatch(artist).includes('juliette') || normalizeForMatch(title).includes('juliette')) {
    return JULIETTE_COVER;
  }
  const lembrada = capaLembrada(artist, title);
  if (lembrada) return lembrada;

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
  for (const attempt of attempts) {
    if (!attempt.term) continue;
    const results = await searchStore(attempt.term, attempt.country);
    for (const r of results) {
      if (!r.artworkUrl100) continue;
      const sa = matchScore(artist, r.artistName || '');
      const st = matchScore(cleaned || title, cleanTitleForSearch(r.trackName || '') || (r.trackName || ''));
      if (sa >= 1 && st >= 1) {
        const score = sa + st;
        if (!best || score > best.score) {
          best = { score, url: r.artworkUrl100.replace('100x100', '600x600') };
        }
      }
    }
    if (best && best.score >= 5) break;
  }
  if (best) lembrarCapa(artist, title, best.url);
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

export function useRadioStatus() {
  const [metadata, setMetadata] = useState<RadioMetadata>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [nowPlaying, setNowPlaying] = useState<NowPlayingSnapshot>({
    trackId: '',
    artist: '',
    title: '',
    cover: null,
    coverSource: 'none',
    confidence: 0,
    rawSong: '',
    updatedAt: 0,
  });
  const prevSongRef = useRef('');
  const localHistoryRef = useRef<string[]>([]);
  const trackVersionRef = useRef(0);

  const proximaChamadaRef = useRef(30);

  const fetchStatus = useCallback(async () => {
    try {
      const resp = await fetch(RADIO_STATUS_URL);
      if (!resp.ok) throw new Error('fetch failed');
      const data: RadioMetadata = await resp.json();
      // Sem pressa: a próxima chamada só quando a música estiver
      // para terminar (a resposta já traz a janela de 7 músicas).
      // Piso de 10s, teto de 240s; sem o campo, volta ao ritmo calmo.
      const espera = Number(data.proxima_chamada_em_s ?? data.termina_em_s ?? 0);
      proximaChamadaRef.current =
        espera > 0 ? Math.min(Math.max(espera, 10), 240) : 30;
      // Guards against known radio-status defects (2026-12-14): the edge
      // function read the unique-listeners field as bitrate (the "1kbps"
      // card) and could pass a SHOUTcast HTML error page as nextSong.
      // The stream is 128 kbps; under 16 kbps is that defect, not a rate.
      // (The edge function source is fixed in the same release; these
      // guards keep the card correct even before that deploy lands.)
      if (!data.bitrate || data.bitrate < 16) data.bitrate = 64;
      if (data.nextSong && /<\/?[a-z][^>]*>/i.test(data.nextSong)) data.nextSong = '';
      data.currentSong = normalizeSongTitle(data.currentSong);
      data.nextSong = normalizeSongTitle(data.nextSong);
      data.history = (data.history || []).map(normalizeSongTitle).filter(Boolean);

      // Build a local history from song changes
      if (data.online && data.currentSong && data.currentSong !== prevSongRef.current) {
        prevSongRef.current = data.currentSong;
        localHistoryRef.current = [
          data.currentSong,
          ...localHistoryRef.current.filter((s) => s !== data.currentSong),
        ].slice(0, 20);
      }

      // Merge: prefer local history, fill with backend history
      const localSet = new Set(localHistoryRef.current);
      const merged = [
        ...localHistoryRef.current,
        ...data.history.filter((s) => !localSet.has(s)),
      ].slice(0, 20);

      data.history = merged.length > 0 ? merged : data.history;
      setMetadata(data);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  // Chamada agendada pela própria resposta: pergunta de novo só
  // quando a música atual estiver terminando (Julio, 2026-12-20).
  // O som nunca é proibido — só a pergunta redundante espera.
  useEffect(() => {
    let vivo = true;
    let timer: ReturnType<typeof setTimeout> | null = null;
    const ciclo = async () => {
      await fetchStatus();
      if (!vivo) return;
      timer = setTimeout(ciclo, proximaChamadaRef.current * 1000);
    };
    void ciclo();
    return () => {
      vivo = false;
      if (timer) clearTimeout(timer);
    };
  }, [fetchStatus]);

  // ─── Atomic now-playing update with race condition guard ───────────
  // When the song changes, we assign a new version ID. The art fetch
  // carries that version ID — if a stale fetch returns after the song
  // has changed again, we discard it. This prevents "cover B + title A".
  useEffect(() => {
    const rawSong = metadata.currentSong;
    if (!rawSong || !metadata.online) {
      // Don't clear on every poll — only when actually going offline
      if (!metadata.online && nowPlaying.trackId) {
        setNowPlaying({
          trackId: '',
          artist: '',
          title: '',
          cover: null,
          coverSource: 'none',
          confidence: 0,
          rawSong: '',
          updatedAt: Date.now(),
        });
      }
      return;
    }

    // Only update when the song actually changes
    if (rawSong === nowPlaying.rawSong) return;

    // Assign a new version ID for this track detection cycle
    const version = ++trackVersionRef.current;
    const track = identifyTrack(rawSong);
    const artist = track.artist || '';
    const title = track.title || '';

    // Immediately update artist + title (no cover yet)
    setNowPlaying({
      trackId: `v${version}`,
      artist,
      title,
      cover: null,
      coverSource: 'none',
      confidence: artist && title ? 50 : 20,
      rawSong,
      updatedAt: Date.now(),
    });

    if (!artist || !title) return;

    // Fetch cover — this is async and may complete after the next song change
    let cancelled = false;
    fetchAlbumArt(artist, title).then((url) => {
      // Race condition guard: only apply if we're still on the same version
      if (cancelled) return;
      if (version !== trackVersionRef.current) {
        return;
      }

      setNowPlaying((prev) => {
        // Double-check: only update if still the same track
        if (prev.trackId !== `v${version}`) return prev;

        return {
          ...prev,
          cover: url || null,
          coverSource: url ? 'itunes' : 'fallback',
          confidence: url ? 70 : 40,
          updatedAt: Date.now(),
        };
      });
    });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [metadata.currentSong, metadata.online]);

  // Backwards-compatible albumArt for components that still use it
  const albumArt = nowPlaying.cover;

  return { metadata, loading, error, albumArt, nowPlaying };
}
