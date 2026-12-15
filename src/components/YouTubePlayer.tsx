import { useRef, useState, useCallback, useEffect } from 'react';
import { Youtube, AlertCircle, Loader2, Disc3, Search, X, Play, SkipForward, VolumeX, RefreshCw, Film } from 'lucide-react';
import { useRadioStatus, fetchAlbumArt } from '@/hooks/useRadioStatus';
import { identifyTrack } from '@/utils/songTitle';
import { useSyncClock } from '@/context/SyncClockContext';
import { SUPABASE_ANON_KEY } from '@/data/site';
import Equalizer from './Equalizer';

// ─── Types ─────────────────────────────────────────────────────────────

interface FindResult {
  videoId: string;
  title: string;
  channel: string;
  source: string;
}

interface SearchResult {
  videoIds: string[];
  query?: string;
  error?: string;
  errorType?: string;
  cached?: boolean;
  source?: string;
}

// ─── Validation ─────────────────────────────────────────────────────────

function isValidVideoId(id: string): boolean {
  if (!id || id.length !== 11) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(id);
}

function buildEmbedUrl(videoId: string, startTime: number = 0): string {
  const start = Math.max(0, Math.floor(startTime));
  return `https://www.youtube.com/embed/${videoId}?autoplay=1&mute=1&playsinline=1&controls=1&rel=0&modestbranding=1&start=${start}`;
}

// ─── Local cache: "artist|title" → videoId ──────────────────────────────

const videoCache = new Map<string, string>();
const searchPromises = new Map<string, Promise<string[]>>();

// ─── findYouTubeVideo: search public YouTube, NO API key ────────────────

async function findYouTubeVideo(artist: string, title: string, version?: string): Promise<string[]> {
  const cacheKey = `${artist}|${title}`.toLowerCase();
  const searchKey = `${artist}::${title}::${version || ''}`.toLowerCase();

  // Check local cache first
  if (videoCache.has(cacheKey)) {
    console.log('[YOUTUBE] Cache hit:', cacheKey, '→', videoCache.get(cacheKey));
    return [videoCache.get(cacheKey)!];
  }

  // Deduplicate in-flight searches
  if (searchPromises.has(searchKey)) return searchPromises.get(searchKey)!;

  console.log('[YOUTUBE] Modo: PUBLIC SEARCH / NO API');
  console.log('[SEARCH] Artista:', artist, '| Título:', title, version ? `| Versão: ${version}` : '');

  const params = new URLSearchParams({ artist, title });
  if (version) params.set('version', version);
  const headers: Record<string, string> = {};
  if (SUPABASE_ANON_KEY) headers['apikey'] = SUPABASE_ANON_KEY;

  const promise = fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/youtube-search?${params}`,
    { headers },
  )
    .then(async (r) => {
      const data: SearchResult = await r.json().catch(() => ({ videoIds: [], error: 'parse error', errorType: 'PARSER_ERROR' }));

      if (data.error) {
        console.error('[SEARCH_FAILED]', data.errorType, data.error);
      }

      const ids = (data.videoIds || []).filter(isValidVideoId);

      if (ids.length > 0) {
        console.log('[SEARCH] Resultado encontrado');
        console.log('[VIDEO] VIDEO_ID:', ids[0]);
        // Cache the first result locally
        videoCache.set(cacheKey, ids[0]);
        console.log('[YOUTUBE] Armazenado em cache:', cacheKey, '→', ids[0]);
      } else {
        console.error('[NO_PUBLIC_RESULT] Nenhum vídeo encontrado');
      }

      return ids;
    })
    .catch((err) => {
      console.error('[NETWORK_ERROR]', err);
      return [];
    });

  searchPromises.set(searchKey, promise);
  return promise;
}

// ─── updateEmbeddedYouTubePlayer: load videoId into the iframe ─────────

type PlayerStatus = 'idle' | 'searching' | 'playing' | 'updating' | 'notfound' | 'embederror';

// ─── Component ─────────────────────────────────────────────────────────

interface YouTubePlayerProps {
  /** Image URL shown as a full-screen overlay between video transitions (e.g. radio logo on TV page). */
  transitionImage?: string;
}

export default function YouTubePlayer({ transitionImage }: YouTubePlayerProps) {
  const { metadata, albumArt } = useRadioStatus();
  const currentSong = metadata.currentSong;
  const online = metadata.online;
  const { getTrackElapsedTime, clock } = useSyncClock();

  const lastSongRef = useRef('');
  const videoQueueRef = useRef<string[]>([]);
  const queueIdxRef = useRef(0);

  const [videoId, setVideoId] = useState<string | null>(null);
  const [iframeSrc, setIframeSrc] = useState<string | null>(null);
  const [playerActive, setPlayerActive] = useState(false);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [ytArt, setYtArt] = useState<string | null>(null);
  const [showPrompt, setShowPrompt] = useState(true);

  // Manual test panel
  const [showTest, setShowTest] = useState(false);
  const [testArtist, setTestArtist] = useState('');
  const [testTitle, setTestTitle] = useState('');
  const [testResult, setTestResult] = useState<string | null>(null);

  const track = identifyTrack(currentSong);
  const displayArt = ytArt || albumArt;
  const hasSong = Boolean(track.artist || track.title);

  // ─── updateEmbeddedYouTubePlayer: puts the videoId into the iframe ───
  const updateEmbeddedYouTubePlayer = useCallback((vidId: string) => {
    if (!isValidVideoId(vidId)) {
      console.error('[PLAYER] VIDEO_ID inválido, descartando:', vidId);
      return;
    }

    const elapsed = getTrackElapsedTime();
    const videoTime = elapsed + clock.videoOffset;
    console.log('[SYNC] YouTube time:', videoTime.toFixed(2) + 's', '| elapsed:', elapsed.toFixed(2) + 's', '| offset:', clock.videoOffset);

    const url = buildEmbedUrl(vidId, videoTime);
    console.log('[PLAYER] Carregando embed');
    console.log('[PLAYER]', url);
    setVideoId(vidId);
    setIframeSrc(url);
    setStatus('playing');
    console.log('[PLAYER] Vídeo inserido no DOM');
  }, [getTrackElapsedTime, clock.videoOffset]);

  // ─── Try next video in the queue ───
  const tryNextVideo = useCallback(() => {
    const queue = videoQueueRef.current;
    const nextIdx = queueIdxRef.current + 1;
    if (nextIdx < queue.length) {
      queueIdxRef.current = nextIdx;
      const nextId = queue[nextIdx];
      console.log('[PLAYER] Tentando próximo vídeo:', nextId);
      updateEmbeddedYouTubePlayer(nextId);
    } else {
      console.log('[PLAYER] Sem mais vídeos na fila');
      setStatus('notfound');
    }
  }, [updateEmbeddedYouTubePlayer]);

  // ─── Detect song change → findYouTubeVideo → updateEmbeddedYouTubePlayer ───
  useEffect(() => {
    if (!currentSong || currentSong === lastSongRef.current) return;
    lastSongRef.current = currentSong;

    console.log('[TRACK]', currentSong);
    console.log('[TRACK] Artista:', track.artist);
    console.log('[TRACK] Título:', track.title);
    if (track.version) console.log('[TRACK] Versão:', track.version);

    setYtArt(null);
    videoQueueRef.current = [];
    queueIdxRef.current = 0;

    if (!track.artist && !track.title) {
      console.log('[TRACK] Sem artista nem título — pulando busca');
      if (playerActive) setStatus('idle');
      return;
    }
    if (!online) {
      console.log('[TRACK] Rádio offline — pulando busca');
      if (playerActive) setStatus('idle');
      return;
    }

    if (playerActive) setStatus('updating');
    else setStatus('searching');

    fetchAlbumArt(track.artist, track.title).then((url) => setYtArt(url));

    // findYouTubeVideo → videoIds → updateEmbeddedYouTubePlayer
    findYouTubeVideo(track.artist, track.title, track.version).then((videoIds) => {
      if (videoIds.length > 0) {
        videoQueueRef.current = videoIds;
        queueIdxRef.current = 0;
        if (playerActive) {
          // Player is active — immediately load the video into the embed
          updateEmbeddedYouTubePlayer(videoIds[0]);
        } else {
          // Store the video ID — it will be loaded when the user activates
          setVideoId(videoIds[0]);
          setStatus('idle');
        }
      } else {
        // NOT FOUND — do NOT disable the player, keep monitoring
        console.log('[PLAYER] Vídeo não encontrado — continuando aguardando próxima música');
        setVideoId(null);
        if (playerActive) setStatus('notfound');
        else setStatus('idle');
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSong, online, playerActive]);

  // ─── Activate player — triggered by user click ───
  const activate = useCallback(() => {
    console.log('[PLAYER] Ativação solicitada');
    console.log('[PLAYER] Player ativado');
    setShowPrompt(false);
    setPlayerActive(true);

    if (videoId && isValidVideoId(videoId)) {
      // We already have a searched video — load it into the embed immediately
      console.log('[PLAYER] Vídeo já disponível:', videoId);
      updateEmbeddedYouTubePlayer(videoId);
    } else if (hasSong && online) {
      // No video yet — search will trigger via the song-change effect
      console.log('[PLAYER] Aguardando busca do vídeo atual');
      setStatus('searching');
      // Force re-trigger of the song change effect
      lastSongRef.current = '';
    } else {
      setStatus('idle');
    }
  }, [videoId, hasSong, online, updateEmbeddedYouTubePlayer]);

  // ─── Manual test ───
  const runTest = useCallback(() => {
    if (!testArtist.trim() && !testTitle.trim()) return;
    setTestResult(null);
    setStatus('searching');
    console.log('[TESTE MANUAL] Artista:', testArtist, '| Título:', testTitle);
    findYouTubeVideo(testArtist.trim(), testTitle.trim()).then((videoIds) => {
      if (videoIds.length > 0) {
        setTestResult(videoIds[0]);
        videoQueueRef.current = videoIds;
        queueIdxRef.current = 0;
        if (playerActive) {
          updateEmbeddedYouTubePlayer(videoIds[0]);
        }
      } else {
        setTestResult(null);
        setStatus('notfound');
      }
    });
  }, [testArtist, testTitle, playerActive, updateEmbeddedYouTubePlayer]);

  // Status badge text
  const statusBadge = (() => {
    if (!playerActive) return null;
    switch (status) {
      case 'searching':
        return { icon: Search, text: 'Procurando vídeo...' };
      case 'updating':
        return { icon: RefreshCw, text: 'Atualizando vídeo...' };
      case 'playing':
        return { icon: VolumeX, text: 'YouTube sem som' };
      case 'notfound':
        return { icon: AlertCircle, text: 'Vídeo não encontrado' };
      case 'embederror':
        return { icon: AlertCircle, text: 'Vídeo não permite incorporação' };
      default:
        return null;
    }
  })();

  const StatusIcon = statusBadge?.icon;
  const showLoading = status === 'searching' || status === 'updating';
  const showTransition = showLoading && transitionImage;

  if (iframeSrc) {
    console.log('[PLAYER] Iframe src:', iframeSrc);
  }

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite shadow-metal">
      {/* Header bar */}
      <div className="flex items-center justify-between border-b border-white/10 bg-rock-red/10 px-5 py-3">
        <div className="flex items-center gap-2">
          <Youtube className="h-5 w-5 text-rock-red-bright" />
          <span className="font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-rock-red-bright">
            Player Visual
          </span>
        </div>
        <div className="flex items-center gap-2">
          {status === 'playing' && <Equalizer active={true} bars={5} className="h-5" />}
          {playerActive && statusBadge && StatusIcon && (
            <span className="flex items-center gap-1 font-condensed text-xs uppercase tracking-wider text-white/50">
              <StatusIcon className={`h-3.5 w-3.5 ${showLoading ? 'animate-spin' : ''}`} />
              {statusBadge.text}
            </span>
          )}
          <button
            onClick={() => setShowTest((s) => !s)}
            className="flex items-center gap-1 rounded-lg border border-white/10 px-2 py-1 font-condensed text-xs uppercase tracking-wider text-white/50 transition hover:border-rock-red/40 hover:text-rock-red-bright"
            title="Testar busca manualmente"
          >
            <Search className="h-3.5 w-3.5" />
            Testar
          </button>
        </div>
      </div>

      {/* Manual test panel */}
      {showTest && (
        <div className="border-b border-white/10 bg-rock-black/60 px-5 py-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="font-condensed text-sm uppercase tracking-wider text-white/60">
              Teste de busca YouTube
            </span>
            <button onClick={() => setShowTest(false)} className="text-white/40 hover:text-rock-red">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              placeholder="Artista (ex: Black Sabbath)"
              value={testArtist}
              onChange={(e) => setTestArtist(e.target.value)}
              className="flex-1 rounded-lg border border-white/10 bg-rock-graphite px-3 py-2 font-condensed text-sm text-white placeholder-white/30 focus:border-rock-red/50 focus:outline-none"
            />
            <input
              type="text"
              placeholder="Música (ex: Never Say Die)"
              value={testTitle}
              onChange={(e) => setTestTitle(e.target.value)}
              className="flex-1 rounded-lg border border-white/10 bg-rock-graphite px-3 py-2 font-condensed text-sm text-white placeholder-white/30 focus:border-rock-red/50 focus:outline-none"
            />
            <button
              onClick={runTest}
              disabled={showLoading || (!testArtist.trim() && !testTitle.trim())}
              className="flex items-center justify-center gap-2 rounded-lg bg-rock-red px-4 py-2 font-condensed text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-rock-red-bright disabled:opacity-40"
            >
              {showLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
              Buscar
            </button>
          </div>
          {testResult && (
            <div className="mt-3 rounded-lg border border-rock-red/30 bg-rock-red/5 px-3 py-2">
              <p className="font-condensed text-sm text-white/80">
                Video ID: <span className="text-rock-gold">{testResult}</span>
              </p>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col items-center gap-5 p-6 sm:p-8">
        {/* ── AUTO-PROMPT (before activation) ── */}
        {!playerActive && showPrompt && (
          <div className="w-full rounded-2xl border border-rock-red/30 bg-gradient-to-b from-rock-red/10 to-transparent p-6 text-center">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full border-2 border-rock-red/40 bg-rock-black/60">
              <Film className="h-8 w-8 text-rock-red-bright" />
            </div>
            <h3 className="font-display text-2xl tracking-wide text-white">
              Player Visual da Rádio
            </h3>
            <p className="mt-2 font-condensed text-sm text-white/60">
              Ativar player visual?
            </p>
            <p className="mt-1 max-w-sm font-condensed text-sm text-white/40">
              Este player exibirá automaticamente os vídeos das músicas que estão tocando na Rádio Tatuapé FM.
            </p>
            <button
              onClick={activate}
              className="btn-rock-primary mt-5 flex items-center gap-3 text-base"
            >
              <Play className="h-5 w-5" fill="currentColor" />
              ATIVAR PLAYER
            </button>
            <p className="mt-3 font-condensed text-xs uppercase tracking-wider text-white/30">
              O vídeo do YouTube toca sem som. O áudio continua sendo da rádio.
            </p>
          </div>
        )}

        {/* ── BEFORE ACTIVATION (after prompt dismissed) ── */}
        {!playerActive && !showPrompt && (
          <>
            {/* Album art preview */}
            <div className="relative h-44 w-44 overflow-hidden rounded-2xl border-2 border-rock-metal bg-rock-black shadow-glow sm:h-52 sm:w-52">
              {displayArt ? (
                <img
                  src={displayArt}
                  alt={`Capa de ${track.artist || ''}`}
                  className="h-full w-full object-cover"
                  loading="lazy"
                />
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                  <Disc3 className="h-10 w-10 text-rock-red/60" />
                  <p className="font-display text-sm leading-tight tracking-wide text-white/70">
                    RÁDIO TATUAPÉ FM
                  </p>
                </div>
              )}
            </div>

            {/* Song info */}
            <div className="text-center">
              {hasSong ? (
                <>
                  <p className="font-display text-2xl tracking-wide text-white sm:text-3xl">
                    {track.artist || 'Artista desconhecido'}
                  </p>
                  <p className="mt-1 font-condensed text-xl text-rock-gold sm:text-2xl">
                    {track.title || currentSong}
                  </p>
                </>
              ) : (
                <p className="font-condensed text-lg text-white/50">
                  {online ? 'Aguardando música...' : 'Rádio offline'}
                </p>
              )}
            </div>

            {showLoading && (
              <div className="flex items-center gap-2 text-white/60">
                <Loader2 className="h-5 w-5 animate-spin text-rock-red" />
                <span className="font-condensed text-sm uppercase tracking-wider">
                  Procurando vídeo...
                </span>
              </div>
            )}

            <button
              onClick={activate}
              className="btn-rock-primary flex items-center gap-3 text-base"
            >
              <Play className="h-5 w-5" fill="currentColor" />
              ATIVAR PLAYER
            </button>

            <p className="max-w-xs text-center font-condensed text-xs uppercase tracking-wider text-white/30">
              O vídeo do YouTube toca sem som. O áudio continua sendo da rádio.
            </p>
          </>
        )}

        {/* ── AFTER ACTIVATION ── */}
        {playerActive && (
          <>
            {/* ── YOUTUBE EMBED — persistent iframe, video swaps via src change ── */}
            <div
              id="youtube-player-container"
              className="relative mx-auto w-full max-w-[560px] overflow-hidden rounded-2xl border-2 border-rock-metal bg-rock-black shadow-glow"
            >
              {/* 16:9 responsive container */}
              <div className="relative w-full" style={{ paddingBottom: '56.25%' }}>
                {/* Always-mounted iframe — src changes without remounting, preserving fullscreen */}
                {iframeSrc ? (
                  <iframe
                    id="youtube-player"
                    src={iframeSrc}
                    title="Rádio Tatuapé FM — Player Visual"
                    frameBorder={0}
                    className="absolute left-0 top-0 h-full w-full border-0"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                ) : (
                  <div className="absolute left-0 top-0 flex h-full w-full items-center justify-center">
                    {transitionImage ? (
                      <img
                        src={transitionImage}
                        alt="Rádio Tatuapé FM"
                        className="h-full w-full object-contain p-8"
                      />
                    ) : showLoading ? (
                      <div className="flex items-center gap-2 text-white/60">
                        <Loader2 className="h-5 w-5 animate-spin text-rock-red" />
                        <span className="font-condensed text-sm uppercase tracking-wider">
                          {status === 'updating' ? 'Atualizando vídeo...' : 'Procurando vídeo...'}
                        </span>
                      </div>
                    ) : status === 'notfound' ? (
                      <div className="flex flex-col items-center gap-3">
                        <AlertCircle className="h-8 w-8 text-rock-gold" />
                        <span className="font-condensed text-sm text-white/60">
                          Vídeo não encontrado — aguardando próxima música.
                        </span>
                      </div>
                    ) : (
                      <div className="flex flex-col items-center gap-2">
                        <Disc3 className="h-8 w-8 text-rock-red/60" />
                        <span className="font-condensed text-sm text-white/50">
                          Aguardando música...
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Transition overlay with logo (between clips, on top of existing iframe) */}
              {showTransition && (
                <div className="absolute inset-0 animate-tvFadeIn bg-rock-black/95">
                  <img
                    src={transitionImage}
                    alt="Rádio Tatuapé FM"
                    className="h-full w-full object-contain opacity-80"
                  />
                  <div className="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-gradient-to-t from-rock-black/70 to-transparent pb-4 pt-8">
                    <Loader2 className="h-4 w-4 animate-spin text-rock-red" />
                    <span className="font-condensed text-xs uppercase tracking-wider text-white/50">
                      {status === 'updating' ? 'Trocando vídeo...' : 'Procurando vídeo...'}
                    </span>
                  </div>
                </div>
              )}

              {/* Loading overlay without transition image (on top of existing iframe) */}
              {showLoading && videoId && !transitionImage && (
                <div className="absolute inset-0 flex items-center justify-center bg-rock-black/80">
                  <div className="flex items-center gap-2 text-white/60">
                    <Loader2 className="h-5 w-5 animate-spin text-rock-red" />
                    <span className="font-condensed text-sm uppercase tracking-wider">
                      {status === 'updating' ? 'Atualizando vídeo...' : 'Procurando vídeo...'}
                    </span>
                  </div>
                </div>
              )}

              {/* Muted indicator overlay (top-right corner) */}
              {status === 'playing' && !showLoading && (
                <div className="pointer-events-none absolute right-2 top-2 flex items-center gap-1 rounded bg-rock-black/70 px-2 py-1">
                  <VolumeX className="h-3.5 w-3.5 text-rock-red-bright" />
                  <span className="font-condensed text-xs uppercase tracking-wider text-white/70">
                    Sem som
                  </span>
                </div>
              )}
            </div>

            {/* Song info below the player */}
            <div className="text-center">
              {hasSong ? (
                <>
                  <p className="font-display text-xl tracking-wide text-white sm:text-2xl">
                    {track.artist || 'Artista desconhecido'}
                  </p>
                  <p className="mt-1 font-condensed text-lg text-rock-gold sm:text-xl">
                    {track.title || currentSong}
                  </p>
                </>
              ) : (
                <p className="font-condensed text-base text-white/50">
                  {online ? 'Aguardando música...' : 'Rádio offline'}
                </p>
              )}
            </div>

            {/* Embed error — try next */}
            {status === 'embederror' && !showLoading && (
              <div className="flex flex-col items-center gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-rock-black/40 px-4 py-3">
                  <AlertCircle className="h-4 w-4 shrink-0 text-rock-gold" />
                  <p className="font-condensed text-sm text-white/60">
                    Este vídeo não permite incorporação. Tentando próximo resultado...
                  </p>
                </div>
                <button
                  onClick={tryNextVideo}
                  className="flex items-center gap-2 rounded-lg border border-rock-red/40 px-4 py-2 font-condensed text-sm uppercase tracking-wider text-rock-red-bright transition hover:bg-rock-red/10"
                >
                  <SkipForward className="h-4 w-4" />
                  Tentar próximo vídeo
                </button>
              </div>
            )}

            {/* YouTube badge */}
            {videoId && status !== 'notfound' && (
              <a
                href={`https://www.youtube.com/watch?v=${videoId}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs text-white/40 transition hover:text-rock-red-bright"
              >
                <Youtube className="h-3.5 w-3.5" />
                <span className="font-condensed uppercase tracking-wider">
                  Vídeo do YouTube (sem som)
                </span>
              </a>
            )}
          </>
        )}
      </div>
    </div>
  );
}
