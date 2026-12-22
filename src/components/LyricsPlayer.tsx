import { useRef, useState, useCallback, useEffect } from 'react';
import { Mic, Loader2, Type, Pause, Play } from 'lucide-react';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { identifyTrack } from '@/utils/songTitle';
import { useSyncClock } from '@/context/SyncClockContext';
import { SUPABASE_ANON_KEY } from '@/data/site';
import Equalizer from './Equalizer';

// ─── Types ─────────────────────────────────────────────────────────────

interface LyricsResponse {
  artist: string;
  title: string;
  lyrics: string;
  synced: boolean;
  source: string;
  error?: string;
  errorType?: string;
}

type LyricsStatus = 'idle' | 'loading' | 'ready' | 'notfound';
type SyncMode = 'synced' | 'visual';

interface LyricLine {
  time: number;  // seconds, -1 = no timestamp
  text: string;
}

// ─── Local cache: "artist|title" → { lyrics, synced } ─────────────────

const lyricsCache = new Map<string, { lyrics: string; synced: boolean }>();
const lyricsPromises = new Map<string, Promise<{ lyrics: string; synced: boolean } | null>>();

// ─── LRC parsing ──────────────────────────────────────────────────────

/**
 * Parse LRC format into timed lines.
 * [00:12.50]First line → { time: 12.5, text: "First line" }
 * Lines without timestamps get time: -1.
 */
function parseLRC(lrcText: string): { lines: LyricLine[]; hasTimestamps: boolean } {
  const rawLines = lrcText.split('\n');
  const lines: LyricLine[] = [];
  let hasTimestamps = false;

  // LRC timestamp pattern: [mm:ss.xx] or [mm:ss.xxx]
  const lrcPattern = /\[(\d{1,3}):(\d{2}(?:\.\d{1,3})?)\]/g;

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Skip metadata tags: [ar:...], [ti:...], [al:...], [by:...], [offset:...]
    if (/^\[(ar|ti|al|by|offset|length|re|ve|au):/i.test(trimmed)) continue;

    const matches = [...trimmed.matchAll(lrcPattern)];
    if (matches.length > 0) {
      // Extract text after the last timestamp
      const lastMatch = matches[matches.length - 1];
      const text = trimmed.slice(lastMatch.index! + lastMatch[0].length).trim();
      const min = parseInt(lastMatch[1], 10);
      const sec = parseFloat(lastMatch[2]);
      const time = min * 60 + sec;
      hasTimestamps = true;
      lines.push({ time, text });
    } else {
      // Plain line, no timestamp
      lines.push({ time: -1, text: trimmed });
    }
  }

  // Sort by time (lines with timestamps only)
  if (hasTimestamps) {
    lines.sort((a, b) => {
      if (a.time < 0 && b.time < 0) return 0;
      if (a.time < 0) return 1;
      if (b.time < 0) return -1;
      return a.time - b.time;
    });
  }

  return { lines, hasTimestamps };
}

// ─── fetchLyrics ──────────────────────────────────────────────────────

async function fetchLyrics(artist: string, title: string): Promise<{ lyrics: string; synced: boolean } | null> {
  const cacheKey = `${artist}|${title}`.toLowerCase();
  const searchKey = `${artist}::${title}`.toLowerCase();

  if (lyricsCache.has(cacheKey)) {
    console.log('[LYRICS] Cache hit:', cacheKey);
    return lyricsCache.get(cacheKey)!;
  }

  if (lyricsPromises.has(searchKey)) return lyricsPromises.get(searchKey)!;

  console.log('[LYRICS] Buscando letra:', artist, '-', title);

  const params = new URLSearchParams({ artist, title });
  const headers: Record<string, string> = {};
  if (SUPABASE_ANON_KEY) headers['apikey'] = SUPABASE_ANON_KEY;

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const promise = (supabaseUrl
    ? fetch(`${supabaseUrl}/functions/v1/lyrics?${params}`, { headers })
    : Promise.reject(new Error('sem VITE_SUPABASE_URL no build'))
  )
    .then(async (r): Promise<{ lyrics: string; synced: boolean } | null> => {
      const data: LyricsResponse = await r.json().catch(() => ({ artist: '', title: '', lyrics: '', synced: false, source: '', error: 'parse error', errorType: 'PARSER_ERROR' }));
      if (data.error && data.errorType !== 'NO_LYRICS') {
        console.error('[LYRICS] Erro:', data.errorType, data.error);
      }
      if (data.lyrics && data.lyrics.trim().length > 0) {
        console.log('[LYRICS] Letra encontrada:', data.lyrics.split('\n').length, 'linhas | synced:', data.synced, '| source:', data.source);
        const result = { lyrics: data.lyrics, synced: data.synced };
        lyricsCache.set(cacheKey, result);
        return result;
      }
      console.log('[LYRICS] Letra não disponível');
      return null;
    })
    .catch(() => null)
    .then(async (result) => {
      if (result) return result;
      // Fallback direto nas fontes já creditadas (lrclib sincronizado,
      // lyrics.ovh texto) com artista/faixa normalizados — a função
      // Supabase pode estar fora do build e a letra sumia pra tudo.
      const clean = (s: string) => s.replace(/\s*\[[^\]]*\]\s*$/, '').trim();
      const a = clean(artist);
      const t = clean(title);
      try {
        const r = await fetch(
          `https://lrclib.net/api/get?artist_name=${encodeURIComponent(a)}&track_name=${encodeURIComponent(t)}`,
        );
        if (r.ok) {
          const d = await r.json();
          const text = (d.syncedLyrics || d.plainLyrics || '').trim();
          if (text) {
            const out = { lyrics: text, synced: Boolean(d.syncedLyrics) };
            lyricsCache.set(cacheKey, out);
            return out;
          }
        }
      } catch { /* segue pro próximo */ }
      try {
        const r = await fetch(
          `https://api.lyrics.ovh/v1/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,
        );
        if (r.ok) {
          const d = await r.json();
          const text = (d.lyrics || '').trim();
          if (text) {
            const out = { lyrics: text, synced: false };
            lyricsCache.set(cacheKey, out);
            return out;
          }
        }
      } catch { /* sem letra */ }
      return null;
    });

  lyricsPromises.set(searchKey, promise);
  return promise;
}

// ─── getCurrentLyricIndex ──────────────────────────────────────────────

function getCurrentLyricIndex(lines: LyricLine[], elapsed: number): number {
  let index = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].time >= 0 && elapsed >= lines[i].time) {
      index = i;
    } else if (lines[i].time >= 0) {
      break;
    }
  }
  return index;
}

// ─── Component ─────────────────────────────────────────────────────────

export default function LyricsPlayer() {
  const { metadata, loading } = useRadioStatus();
  const currentSong = metadata.currentSong;
  const online = metadata.online;
  const statusKnown = !loading || metadata.updatedAt > 0;
  const { clock, getTrackElapsedTime, setLyricsOffset } = useSyncClock();

  const lastTrackIdRef = useRef('');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const rafRef = useRef<number | null>(null);
  const lastLineRef = useRef(-1);

  const [lyrics, setLyrics] = useState<string>('');
  const [lyricLines, setLyricLines] = useState<LyricLine[]>([]);
  const [hasTimestamps, setHasTimestamps] = useState(false);
  const [status, setStatus] = useState<LyricsStatus>('idle');
  const [currentLine, setCurrentLine] = useState(-1);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>('md');
  const [paused, setPaused] = useState(false);
  const [source, setSource] = useState('');

  const track = identifyTrack(currentSong);

  // ─── clearLyrics ───
  const clearLyrics = useCallback(() => {
    console.log('[LYRICS] Limpando letra anterior');
    setLyrics('');
    setLyricLines([]);
    setHasTimestamps(false);
    setCurrentLine(-1);
    setStatus('idle');
    setSource('');
    lastLineRef.current = -1;
    if (rafRef.current) {
      window.clearInterval(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // ─── stopSync ───
  const stopSync = useCallback(() => {
    if (rafRef.current) {
      window.clearInterval(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  // ─── startSync: requestAnimationFrame loop using master clock ───
  const startSync = useCallback((lines: LyricLine[], synced: boolean) => {
    stopSync();
    lastLineRef.current = -1;

    if (lines.length === 0) return;

    const lineDuration = 4; // seconds per line for visual mode

    const tick = () => {
      if (paused) {
        return;
      }

      const elapsed = getTrackElapsedTime();
      let index: number;

      if (synced) {
        index = getCurrentLyricIndex(lines, elapsed);
      } else {
        // Visual mode: estimate based on elapsed time
        index = Math.min(Math.floor(elapsed / lineDuration), lines.length - 1);
      }

      if (index !== lastLineRef.current) {
        lastLineRef.current = index;
        setCurrentLine(index);

        if (index >= 0) {
          console.log('[SYNC] Lyrics line:', index + 1, '| elapsed:', elapsed.toFixed(2) + 's');
        }
      }

    };

    // Immediately set position based on current elapsed time
    const elapsedNow = getTrackElapsedTime();
    let initialIndex: number;
    if (synced) {
      initialIndex = getCurrentLyricIndex(lines, elapsedNow);
    } else {
      initialIndex = Math.min(Math.floor(elapsedNow / lineDuration), lines.length - 1);
    }

    if (initialIndex >= 0) {
      lastLineRef.current = initialIndex;
      setCurrentLine(initialIndex);
      console.log('[SYNC] Letra iniciou na linha', initialIndex + 1, '| elapsed:', elapsedNow.toFixed(2) + 's');
    }

    tick();
    rafRef.current = window.setInterval(tick, 250);
  }, [getTrackElapsedTime, paused, stopSync]);

  // ─── loadLyrics ───
  const loadLyrics = useCallback(async (artistName: string, titleName: string) => {
    console.log('[LYRICS] Carregando letra para:', artistName, '-', titleName);
    setStatus('loading');
    setLyrics('');
    setLyricLines([]);
    setCurrentLine(-1);

    const result = await fetchLyrics(artistName, titleName);

    if (result && result.lyrics.trim().length > 0) {
      const { lines: parsedLines, hasTimestamps: hasTs } = parseLRC(result.lyrics);
      setLyrics(result.lyrics);
      setLyricLines(parsedLines);
      setHasTimestamps(hasTs);
      setSource(result.synced ? 'lrclib' : 'lyrics.ovh');
      setStatus('ready');

      const syncMode = hasTs ? 'synced' : 'visual';
      console.log('[LYRICS] Modo de sincronização:', syncMode, '| timestamps:', hasTs);

      startSync(parsedLines, hasTs);
    } else {
      setStatus('notfound');
    }
  }, [startSync]);

  // ─── Detect song change via master clock trackId ───
  useEffect(() => {
    const trackId = clock.trackId;
    if (!trackId || trackId === lastTrackIdRef.current) return;
    lastTrackIdRef.current = trackId;

    stopSync();
    clearLyrics();

    if (!clock.artist || !clock.title) return;
    if (!online) return;

    loadLyrics(clock.artist, clock.title);
  }, [clock.trackId, clock.artist, clock.title, online, stopSync, clearLyrics, loadLyrics]);

  // ─── Auto-scroll only when line changes (inside container only) ───
  useEffect(() => {
    if (currentLine < 0 || !scrollContainerRef.current) return;

    const container = scrollContainerRef.current;
    const el = lineRefs.current[currentLine];
    if (!el) return;

    const containerHeight = container.clientHeight;
    const elTop = el.offsetTop;
    const elHeight = el.offsetHeight;
    const targetScroll = elTop - containerHeight / 2 + elHeight / 2;

    container.scrollTo({
      top: targetScroll,
      behavior: 'smooth',
    });
  }, [currentLine]);

  // ─── Cleanup on unmount ───
  useEffect(() => {
    return () => stopSync();
  }, [stopSync]);

  // ─── Font size classes ───
  const fontClass = {
    sm: 'text-sm sm:text-base',
    md: 'text-base sm:text-lg',
    lg: 'text-lg sm:text-xl',
  }[fontSize];

  const syncMode: SyncMode = hasTimestamps ? 'synced' : 'visual';

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite shadow-metal">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-rock-red/10 px-5 py-3">
        <div className="flex items-center gap-2">
          <Mic className="h-5 w-5 text-rock-red-bright" />
          <span className="font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-rock-red-bright">
            Letra
          </span>
        </div>
        <div className="flex items-center gap-2">
          {status === 'ready' && <Equalizer active={true} bars={4} className="h-4" />}
          {status === 'ready' && (
            <span className="font-condensed text-xs uppercase tracking-wider text-white/50">
              {syncMode === 'synced' ? 'Sincronizado' : 'Visual'}
            </span>
          )}
          {status === 'ready' && (
            <button
              onClick={() => setPaused((p) => !p)}
              className="flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 text-white/50 transition hover:border-rock-red/40 hover:text-rock-red-bright"
              title={paused ? 'Retomar animação' : 'Pausar animação'}
            >
              {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
            </button>
          )}
          <button
            onClick={() => setFontSize((s) => (s === 'sm' ? 'md' : s === 'md' ? 'lg' : 'sm'))}
            className="flex items-center justify-center rounded-lg border border-white/10 px-2 py-1 text-white/50 transition hover:border-rock-red/40 hover:text-rock-red-bright"
            title="Tamanho da letra"
          >
            <Type className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <div className="flex flex-col items-center p-6 sm:p-8">
        {/* ── Song title (altura reservada: nunca muda o tamanho da página) ── */}
        <div className="mb-5 min-h-[76px] text-center sm:min-h-[84px]">
          {(clock.artist || clock.title) && (
            <>
            {clock.artist && (
              <p className="font-display text-xl tracking-wide text-white sm:text-2xl">
                {clock.artist}
              </p>
            )}
            {clock.title && (
              <p className="mt-1 font-condensed text-lg text-rock-gold sm:text-xl">
                {clock.title}
              </p>
            )}
            </>
          )}
        </div>

        {/* ── Loading state ── */}
        {status === 'loading' && (
          <div className="flex w-full flex-col items-center justify-center gap-2 py-6">
            <Loader2 className="h-8 w-8 animate-spin text-rock-red" />
            <span className="font-condensed text-sm uppercase tracking-wider text-white/50">
              Carregando letra...
            </span>
          </div>
        )}

        {/* ── Not found ── */}
        {status === 'notfound' && (
          <div className="flex w-full flex-col items-center justify-center gap-2 py-6">
            <Mic className="h-8 w-8 text-white/20" />
            <span className="font-condensed text-sm text-white/40">
              Letra não disponível para esta música.
            </span>
          </div>
        )}

        {/* ── Idle ── */}
        {status === 'idle' && (
          <div className="flex w-full flex-col items-center justify-center gap-2 py-6">
            <Mic className="h-8 w-8 text-white/20" />
            <span className="font-condensed text-sm text-white/40">
              {online ? 'Aguardando música...' : statusKnown ? 'Rádio offline' : 'Conectando…'}
            </span>
          </div>
        )}

        {/* ── Lyrics display with karaoke effect ── */}
        {status === 'ready' && lyricLines.length > 0 && (
          <div
            ref={scrollContainerRef}
            className="relative max-h-[380px] w-full sm:max-h-[420px] overflow-y-auto scroll-smooth rounded-2xl border border-white/5 bg-rock-black/40 px-4 py-6 sm:px-8"
            style={{ scrollBehavior: 'smooth' }}
          >
            {/* Gradient fade top/bottom */}
            <div className="pointer-events-none sticky top-0 -mt-6 -mx-4 mb-2 h-6 bg-gradient-to-b from-rock-black/80 to-transparent sm:-mx-8" />
            <div className="pointer-events-none sticky bottom-0 -mb-6 -mx-4 mt-2 h-6 bg-gradient-to-t from-rock-black/80 to-transparent sm:-mx-8" />

            <div className="flex flex-col items-center gap-3 py-4">
              {lyricLines.map((line, idx) => {
                const isActive = idx === currentLine;
                const isPast = idx < currentLine;

                return (
                  <p
                    key={idx}
                    ref={(el) => { lineRefs.current[idx] = el; }}
                    className={`text-center font-condensed ${fontClass} leading-relaxed transition-all duration-700 ease-out ${
                      isActive
                        ? 'text-white scale-105 opacity-100 font-semibold'
                        : isPast
                        ? 'text-white/25 scale-100 opacity-50'
                        : 'text-white/40 scale-100 opacity-60'
                    }`}
                    style={{
                      transform: isActive ? 'translateY(0) scale(1.05)' : 'translateY(0) scale(1)',
                      textShadow: isActive
                        ? '0 0 20px rgba(225, 6, 0, 0.4), 0 0 40px rgba(225, 6, 0, 0.15)'
                        : 'none',
                      transition: 'all 0.7s cubic-bezier(0.4, 0, 0.2, 1)',
                    }}
                  >
                    {line.text}
                  </p>
                );
              })}
            </div>
          </div>
        )}

        {/* ── Source attribution ── */}
        {status === 'ready' && source && (
          <p className="mt-3 font-condensed text-xs uppercase tracking-wider text-white/20">
            Letra fornecida por {source}
          </p>
        )}
      </div>
    </div>
  );
}
