import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { useSyncClock } from '@/context/SyncClockContext';
import { identifyTrack } from '@/utils/songTitle';
import {
  findYouTubeVideo,
  getCandidateScore,
  getTrackInfo,
  isDurationCompatible,
  resolveExactClip,
} from '@/utils/youtube';
import { CLIPES_VERIFICADOS } from '@/data/clipesVerificados';

// Legendas do YouTube fora do clipe (Julio, 2026-12-19 18:22): a linha de
// letra sobre o vídeo some — sobre o clipe, nada. A seção de letras do
// site (LyricsPlayer) continua existindo fora da área do vídeo.
function semLegendas(player: YT.Player) {
  try {
    player.unloadModule?.('captions');
  } catch {
    // módulo ainda não carregado
  }
  try {
    player.setOption?.('captions', 'track', {});
  } catch {
    // sem faixa de legenda ativa
  }
}

// Cards de fim de clipe: relacionados só de clipes aprovados (mapa
// verificado à mão) — nada inventado.
const RELACIONADOS = Object.entries(CLIPES_VERIFICADOS)
  .filter(([chave], i, arr) => arr.findIndex(([, v]) => v === CLIPES_VERIFICADOS[chave]) === i)
  .map(([chave, id]) => {
    const [artista, titulo] = chave.split('|');
    const bonito = (s: string) => s.replace(/\b\w/g, (c) => c.toUpperCase());
    return { id, rotulo: `${bonito(artista)} — ${bonito(titulo)}` };
  });

interface NetworkInformationLike extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

let youtubeApiPromise: Promise<void> | null = null;

function loadYouTubeApi(): Promise<void> {
  if (window.YT?.Player) return Promise.resolve();
  if (youtubeApiPromise) return youtubeApiPromise;

  youtubeApiPromise = new Promise<void>((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady;
    const timeout = window.setTimeout(() => {
      if (window.YT?.Player) resolve();
      else reject(new Error('YouTube IFrame API timeout'));
    }, 12000);

    window.onYouTubeIframeAPIReady = () => {
      window.clearTimeout(timeout);
      previous?.();
      resolve();
    };

    const script = document.createElement('script');
    script.src = 'https://www.youtube.com/iframe_api';
    script.async = true;
    script.onerror = () => {
      window.clearTimeout(timeout);
      reject(new Error('YouTube IFrame API failed to load'));
    };
    document.head.appendChild(script);
  });

  return youtubeApiPromise;
}

function canUseBackgroundVideo(): boolean {
  if (typeof window === 'undefined') return false;
  // Dentro do aplicativo desktop o embed do YouTube derruba o
  // renderizador (visto sob Wine): o app usa o fundo animado local.
  if (document.documentElement.dataset.radioDesktopApp === '1') return false;
  if (navigator.userAgent.includes('Electron')) return false;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
  // Celular: sem video de fundo (Julio 2026-12-19) — no mobile fica a
  // capa do album / logo animado; o clipe e so na versao desktop.
  if (window.matchMedia('(max-width: 1023px)').matches) return false;

  const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
  if (connection?.saveData) return false;
  if (connection?.effectiveType === 'slow-2g' || connection?.effectiveType === '2g') return false;

  return true;
}

/**
 * Fundo em vídeo do hero: o clipe da faixa que está no ar, mudo, em loop,
 * atrás do título e dos botões. Se não houver vídeo incorporável, o hero
 * continua com o fundo gráfico atual. O vídeo pausa fora da tela, com a
 * aba oculta, em economia de dados ou com movimento reduzido.
 */
export default function HeroVideoBackground({ recolhido = false }: { recolhido?: boolean }) {
  const { metadata, albumArt } = useRadioStatus();
  const { getTrackElapsedTime, clock } = useSyncClock();

  const track = useMemo(() => identifyTrack(metadata.currentSong), [metadata.currentSong]);
  const artist = track.artist || '';
  const title = track.title || '';
  const version = track.version || '';
  // Título completo com a versão (cidade/data do ao vivo): é assim que
  // o catálogo nomeia as versões — sem isso, "Sad But True" de
  // Landover casa com o clipe de estúdio (Julio, 2026-12-18 21:02).
  const fullTitle = version ? `${title} (${version})` : title;
  const ehAnuncio = /an[uú]ncio|comercial|patroc[ií]nio|vinheta|dj muse|rádio tatuapé/i.test(
    `${artist} ${title}`,
  );
  const trackKey =
    metadata.online && (artist || title)
      ? `${artist}|${title}|${version}`.toLowerCase()
      : '';

  const [allowed, setAllowed] = useState(false);
  // Modo leve automático (Julio, 2026-12-20): a engenharia quantifica
  // o aparelho e calibra sozinha — se os quadros estão pesados
  // (mediana > 50ms por 5s), o clipe desliga e fica só a capa
  // bonita, protegendo o áudio. Escolha manual guardada vence.
  const [modoLeve, setModoLeve] = useState<boolean>(() => {
    try { return localStorage.getItem('tatuape-modo-leve') === '1'; } catch { return false; }
  });
  useEffect(() => {
    let frames: number[] = [];
    let last = performance.now();
    let raf = 0;
    const inicio = performance.now();
    const tick = (t: number) => {
      frames.push(t - last);
      last = t;
      if (t - inicio > 5000) {
        const ordenados = [...frames].sort((a, b) => a - b);
        const mediana = ordenados[Math.floor(ordenados.length / 2)] || 0;
        if (mediana > 50 && !modoLeve) {
          setModoLeve(true);
          try { localStorage.setItem('tatuape-modo-leve', '1'); } catch { /* sem storage */ }
        }
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [apiReady, setApiReady] = useState(false);
  const [documentVisible, setDocumentVisible] = useState(
    () => typeof document === 'undefined' || !document.hidden,
  );
  const [heroVisible, setHeroVisible] = useState(true);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [queue, setQueue] = useState<string[]>([]);
  const [index, setIndex] = useState(0);
  const [playerReady, setPlayerReady] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  // Bumper preto entre as músicas (Fire Blast 2027, aprovado pelo Julio):
  // toca na troca de faixa enquanto o próximo clipe carrega por baixo.
  const [bumperActive, setBumperActive] = useState(false);
  // Sincronização por ritmo (Julio, 2026-12-18): a transição fica por
  // cima do vídeo com transparência enquanto o sync não trava; quando
  // o desvio fica < 0,6s, ela sai e o clipe aparece sincronizado.
  const [syncLocked, setSyncLocked] = useState(false);
  const [syncPulse, setSyncPulse] = useState(false);
  const [syncDriftMs, setSyncDriftMs] = useState(-1);
  // Cards de fim de clipe (Julio, 2026-12-19 18:22): aparecem no fim do
  // clipe/transição de faixa e somem quando o próximo clipe começa.
  const [showCards, setShowCards] = useState(false);
  const cardsTimerRef = useRef<number | null>(null);
  const cardsSinceRef = useRef(0);
  const prevTrackKeyRef = useRef('');

  const mostrarCards = useCallback(() => {
    cardsSinceRef.current = Date.now();
    setShowCards(true);
    if (cardsTimerRef.current !== null) window.clearTimeout(cardsTimerRef.current);
    cardsTimerRef.current = window.setTimeout(() => setShowCards(false), 9000);
  }, []);

  // Transição de faixa: cards de cortesia enquanto o próximo clipe entra.
  useEffect(() => {
    if (prevTrackKeyRef.current && trackKey && prevTrackKeyRef.current !== trackKey) {
      mostrarCards();
    }
    if (trackKey) prevTrackKeyRef.current = trackKey;
  }, [trackKey, mostrarCards]);

  // Próximo clipe travou no sync: cards saem (mínimo de 4s de tela).
  useEffect(() => {
    if (syncLocked && showCards && Date.now() - cardsSinceRef.current > 4000) {
      setShowCards(false);
    }
  }, [syncLocked, showCards]);

  const activeVideoId = queue[index] || null;
  const relacionado = useMemo(() => {
    const opcoes = RELACIONADOS.filter((r) => r.id !== activeVideoId);
    if (!opcoes.length) return null;
    let h = 0;
    for (const c of trackKey) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return opcoes[h % opcoes.length];
  }, [activeVideoId, trackKey]);
  const shouldPlay = allowed && !modoLeve && documentVisible && heroVisible && Boolean(activeVideoId) && !failed;

  const wrapRef = useRef<HTMLDivElement | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YT.Player | null>(null);
  const queueRef = useRef<string[]>([]);
  const indexRef = useRef(0);
  const shouldPlayRef = useRef(false);
  const playingRef = useRef(false);
  const loadedVideoRef = useRef<string | null>(null);
  const searchTokenRef = useRef(0);
  const expectedDurationRef = useRef(0);
  // Clipe exato (fonte do MP3): dispensa o portão de duração.
  const exactClipRef = useRef(false);
  // O site se adapta ao clipe (Julio, 2026-12-20): quadro no formato
  // nativo do vídeo (4:3, 16:9...), fundo desfocado do próprio clipe.
  const [clipAspect, setClipAspect] = useState(16 / 9);
  // Ajuste de sincronia do clipe exato (intro do vídeo != intro do MP3).
  const clipOffsetRef = useRef(0);
  // Grade de batidas do clipe (marcadores de ritmo medidos na VM).
  const ritmoRef = useRef({ bpm: 0, fase: 0 });
  const syncLockedRef = useRef(false);
  // Depois de um seek, o player leva um tempo para assentar: sem esta
  // pausa o vigia mede o desvio no meio do seek e busca de novo a cada
  // segundo (tempestade de seeks que nunca trava em maquina lenta).
  const seekCooldownUntilRef = useRef(0);
  const bumperSinceRef = useRef(0);

  // Encaixa um instante do clipe na batida mais próxima da grade.
  const snapToBeat = (t: number) => {
    const { bpm, fase } = ritmoRef.current;
    if (!bpm || bpm <= 0) return t;
    const periodo = 60 / bpm;
    const k = Math.round((t - fase) / periodo);
    return Math.max(0, fase + k * periodo);
  };
  const loadTimeoutRef = useRef<number | null>(null);
  const bumperVideoRef = useRef<HTMLVideoElement | null>(null);
  const loopVideoRef = useRef<HTMLVideoElement | null>(null);
  const bumperTimeoutRef = useRef<number | null>(null);
  const lastBumperTrackRef = useRef('');

  useEffect(() => {
    trackKeyRef.current = trackKey;
  }, [trackKey]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  useEffect(() => {
    shouldPlayRef.current = shouldPlay;
  }, [shouldPlay]);

  useEffect(() => {
    playingRef.current = isPlaying;
  }, [isPlaying]);

  const clearLoadTimeout = useCallback(() => {
    if (loadTimeoutRef.current !== null) {
      window.clearTimeout(loadTimeoutRef.current);
      loadTimeoutRef.current = null;
    }
  }, []);

  // Tentativas de recarregar o mesmo clipe antes de desistir da fila.
  // No celular, loadVideoById com seek pode passar de 7s até o PLAYING;
  // desistir na primeira demora deixava o hero só no logo a faixa toda
  // (Julio, 2026-12-18: "entra logo mas aí não entra o clipe").
  const loadRetriesRef = useRef(0);
  // Vídeos que o YouTube recusou no embed (erro 101/150: incorporação
  // bloqueada — comum em VEVO, inclusive no clipe exato de origem do
  // MP3). Bloqueado não se recarrega: avança e, se a fila era só o
  // exato, a busca ranqueada monta a fila reserva.
  const blockedIdsRef = useRef<Set<string>>(new Set());
  const fallbackLoadedRef = useRef(false);
  const trackRef = useRef({ artist: '', title: '', version: '' });
  const lastSearchTrackRef = useRef('');
  // Dono do clipe carregado: clipe de faixa anterior nunca continua
  // tocando/loopando quando a faixa muda (Julio, 2026-12-18: clipe
  // preso em loop enquanto outra música já tocava).
  const clipTrackKeyRef = useRef('');
  const trackKeyRef = useRef('');
  // Muda a cada retry para o efeito de troca rodar de novo mesmo
  // quando o videoId recarregado é o mesmo.
  const [reloadNonce, setReloadNonce] = useState(0);
  // O vigia abaixo incrementa isto para refazer a busca da faixa
  // quando o clipe não entrou (fila vazia ou falha declarada).
  const [searchRetry, setSearchRetry] = useState(0);
  // Quando todos os candidatos caem no portão de duração, a régua pode
  // estar errada (catálogo casou outra faixa): uma passada sem portão.
  const durationGateOffRef = useRef(false);

  const tryNextVideo = useCallback((reason: 'timeout' | 'error' | 'gate' = 'timeout') => {
    const currentId = queueRef.current[indexRef.current];
    if (reason === 'error' && currentId) blockedIdsRef.current.add(currentId);

    const next = indexRef.current + 1;
    if (next < queueRef.current.length) {
      indexRef.current = next;
      setIndex(next);
      setIsPlaying(false);
      playingRef.current = false;
      return;
    }

    // Fila esgotada por demora: recarrega o candidato algumas vezes
    // antes de desistir — demora de rede não é clipe errado. Erro de
    // embed não recarrega o mesmo vídeo (bloqueado continua bloqueado).
    if (reason === 'timeout' && loadRetriesRef.current < 2 && queueRef.current.length > 0) {
      loadRetriesRef.current += 1;
      loadedVideoRef.current = null;
      indexRef.current = 0;
      setIndex(0);
      setIsPlaying(false);
      playingRef.current = false;
      setFailed(false);
      setReloadNonce((n) => n + 1);
      return;
    }

    // A fila era só o clipe exato (ou acabou): monta a reserva pela
    // busca ranqueada, sem os vídeos bloqueados. Sem isto, um exato
    // com embed bloqueado (101/150) deixava o hero só no logo.
    if (!fallbackLoadedRef.current) {
      fallbackLoadedRef.current = true;
      const { artist: a, title: t, version: v } = trackRef.current;
      if (a || t) {
        const token = searchTokenRef.current;
        findYouTubeVideo(a, t, v, true).then((ids) => {
          if (token !== searchTokenRef.current) return;
          const usable = ids.filter((id) => !blockedIdsRef.current.has(id)).slice(0, 12);
          if (usable.length > 0) {
            exactClipRef.current = false;
            clipTrackKeyRef.current = lastSearchTrackRef.current;
            loadRetriesRef.current = 0;
            loadedVideoRef.current = null;
            queueRef.current = usable;
            setQueue(usable);
            indexRef.current = 0;
            setIndex(0);
            setIsPlaying(false);
            playingRef.current = false;
            setFailed(false);
            setReloadNonce((n) => n + 1);
          } else {
            setFailed(true);
          }
        });
        return;
      }
    }

    if (!durationGateOffRef.current && queueRef.current.length > 0) {
      durationGateOffRef.current = true;
      loadRetriesRef.current = 0;
      loadedVideoRef.current = null;
      indexRef.current = 0;
      setIndex(0);
      setIsPlaying(false);
      playingRef.current = false;
      setFailed(false);
      setReloadNonce((n) => n + 1);
      return;
    }
    setFailed(true);
    setIsPlaying(false);
    playingRef.current = false;
    try {
      playerRef.current?.pauseVideo();
    } catch {
      // O fallback visual já cobre a falha do embed.
    }
  }, []);

  const armLoadTimeout = useCallback(
    (videoId: string, delay = 12000) => {
      clearLoadTimeout();
      loadTimeoutRef.current = window.setTimeout(() => {
        if (
          loadedVideoRef.current === videoId &&
          !playingRef.current &&
          shouldPlayRef.current
        ) {
          tryNextVideo();
        }
      }, delay);
    },
    [clearLoadTimeout, tryNextVideo],
  );

  // Permissão de performance/acessibilidade. A checagem inicial espera um
  // instante ocioso para não disputar com o primeiro desenho do hero.
  useEffect(() => {
    const update = () => setAllowed(canUseBackgroundVideo());
    const mqDesktop = window.matchMedia('(min-width: 1024px)');
    mqDesktop.addEventListener('change', update);
    const idleWindow = window as Window & {
      requestIdleCallback?: (callback: () => void, options?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    let idleId: number | undefined;
    let timeoutId: number | undefined;
    if (idleWindow.requestIdleCallback) {
      idleId = idleWindow.requestIdleCallback(update, { timeout: 1200 });
    } else {
      timeoutId = window.setTimeout(update, 450);
    }

    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const connection = (navigator as Navigator & { connection?: NetworkInformationLike }).connection;
    motionQuery.addEventListener('change', update);
    connection?.addEventListener('change', update);

    return () => {
      if (idleId !== undefined) idleWindow.cancelIdleCallback?.(idleId);
      if (timeoutId !== undefined) window.clearTimeout(timeoutId);
      motionQuery.removeEventListener('change', update);
      mqDesktop.removeEventListener('change', update);
      connection?.removeEventListener('change', update);
    };
  }, []);

  useEffect(() => {
    const onVisibility = () => setDocumentVisible(!document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  useEffect(() => {
    const element = wrapRef.current;
    if (!element) return;

    const resizeObserver = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (rect) setSize({ width: rect.width, height: rect.height });
    });
    resizeObserver.observe(element);

    const intersectionObserver = new IntersectionObserver(
      (entries) => setHeroVisible(Boolean(entries[0]?.isIntersecting)),
      { threshold: 0.03 },
    );
    intersectionObserver.observe(element);

    return () => {
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!allowed) return;
    let cancelled = false;
    loadYouTubeApi()
      .then(() => {
        if (!cancelled) setApiReady(true);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [allowed]);

  // Busca o vídeo da faixa atual com o mesmo mecanismo do Player Visual.
  useEffect(() => {
    if (!allowed || !trackKey) {
      setQueue([]);
      queueRef.current = [];
      setIndex(0);
      indexRef.current = 0;
      setFailed(false);
      setIsPlaying(false);
      playingRef.current = false;
      return;
    }

    const token = ++searchTokenRef.current;
    setFailed(false);
    setIsPlaying(false);
    playingRef.current = false;
    setQueue([]);
    queueRef.current = [];
    setIndex(0);
    indexRef.current = 0;

    expectedDurationRef.current = 0;
    exactClipRef.current = false;
    clipOffsetRef.current = 0;
    ritmoRef.current = { bpm: 0, fase: 0 };
    syncLockedRef.current = false;
    setSyncLocked(false);
    setSyncPulse(false);
    setSyncDriftMs(-1);
    loadRetriesRef.current = 0;
    durationGateOffRef.current = false;
    loadedVideoRef.current = null;
    trackRef.current = { artist, title, version };
    // Bloqueados e reserva valem por faixa: só zeram quando a faixa
    // muda de verdade, não num retry do vigia da mesma faixa.
    if (lastSearchTrackRef.current !== trackKey) {
      lastSearchTrackRef.current = trackKey;
      blockedIdsRef.current = new Set();
      fallbackLoadedRef.current = false;
    }
    getTrackInfo(artist, fullTitle).then((info) => {
      if (token === searchTokenRef.current) {
        expectedDurationRef.current = info.duration;
        setClipAspect(info.aspect || 16 / 9);
      }
    });

    // Primeiro o casamento exato: o vídeo de onde o MP3 foi baixado.
    // Só quando a biblioteca não sabe a origem é que a busca decide.
    resolveExactClip(artist, fullTitle).then((exactId) => {
      if (token !== searchTokenRef.current) return;
      if (exactId && !blockedIdsRef.current.has(exactId)) {
        exactClipRef.current = true;
        clipTrackKeyRef.current = trackKey;
        // Offset + grade de batidas medidos na VM valem só para este vídeo.
        getTrackInfo(artist, fullTitle).then((info) => {
          if (token === searchTokenRef.current) {
            clipOffsetRef.current = info.videoId === exactId ? info.videoOffset : 0;
            ritmoRef.current =
              info.videoId === exactId && info.ritmoBpm > 0
                ? { bpm: info.ritmoBpm, fase: info.ritmoFase }
                : { bpm: 0, fase: 0 };
          }
        });
        queueRef.current = [exactId];
        setQueue([exactId]);
        setIndex(0);
        indexRef.current = 0;
        setFailed(false);
        return;
      }
      // skipExact: o exato já foi resolvido acima (ausente ou bloqueado
      // no embed); aqui só interessam os candidatos da busca.
      findYouTubeVideo(artist, title, version, true).then((ids) => {
        if (token !== searchTokenRef.current) return;
        fallbackLoadedRef.current = true;
        clipTrackKeyRef.current = trackKey;
        const limitedIds = ids.filter((id) => !blockedIdsRef.current.has(id)).slice(0, 12);
        queueRef.current = limitedIds;
        setQueue(limitedIds);
        setIndex(0);
        indexRef.current = 0;
        setFailed(limitedIds.length === 0);
      });
    });
  }, [allowed, trackKey, artist, title, version, searchRetry]);

  // Transição sincronizando (Julio, 2026-12-18): na troca de faixa, o
  // bumper Fire Blast fica POR CIMA do vídeo com transparência enquanto
  // o clipe carrega e o sync por ritmo trava; quando o desvio fica
  // < 0,6s, a transição sai com fade e o clipe aparece sincronizado.
  // Sem trava em 9s (clipe lento/sem grade), libera do mesmo jeito.
  useEffect(() => {
    if (!allowed || !trackKey || lastBumperTrackRef.current === trackKey) return;
    lastBumperTrackRef.current = trackKey;
    bumperSinceRef.current = Date.now();
    setBumperActive(true);
    const video = bumperVideoRef.current;
    if (video) {
      try {
        video.currentTime = 0;
        void video.play().catch(() => undefined);
      } catch {
        // Sem autoplay do bumper, o failsafe abaixo libera a tela.
      }
    }
    if (bumperTimeoutRef.current !== null) window.clearTimeout(bumperTimeoutRef.current);
    bumperTimeoutRef.current = window.setTimeout(() => setBumperActive(false), 9000);
  }, [allowed, trackKey]);

  // Sync travou: transição sai (respeitando 1,5s mínimos de tela).
  useEffect(() => {
    if (!syncLocked || !bumperActive) return;
    const espera = Math.max(0, 1500 - (Date.now() - bumperSinceRef.current));
    const t = window.setTimeout(() => setBumperActive(false), espera);
    return () => window.clearTimeout(t);
  }, [syncLocked, bumperActive]);

  // Loop preto sem clipe: fundo vivo quando não há clipe tocando.
  useEffect(() => {
    const video = loopVideoRef.current;
    if (!video) return;
    if (allowed && documentVisible && heroVisible) {
      void video.play().catch(() => undefined);
    } else {
      video.pause();
    }
  }, [allowed, documentVisible, heroVisible]);

  useEffect(() => {
    return () => {
      if (bumperTimeoutRef.current !== null) window.clearTimeout(bumperTimeoutRef.current);
    };
  }, []);

  // Cria o player uma vez. Troca de faixa reutiliza o mesmo iframe.
  useEffect(() => {
    if (!apiReady || !allowed || !activeVideoId || playerRef.current || !hostRef.current) return;

    const target = document.createElement('div');
    target.className = 'h-full w-full';
    hostRef.current.replaceChildren(target);
    loadedVideoRef.current = activeVideoId;

    const player = new window.YT.Player(target, {
      videoId: activeVideoId,
      playerVars: {
        autoplay: 1,
        mute: 1,
        controls: 0,
        disablekb: 1,
        fs: 0,
        iv_load_policy: 3,
        loop: 1,
        playlist: activeVideoId,
        modestbranding: 1,
        playsinline: 1,
        cc_load_policy: 0,
        rel: 0,
        enablejsapi: 1,
        origin: window.location.origin,
        vq: 'small',
      },
      events: {
        onReady: (event) => {
          setPlayerReady(true);
          event.target.mute();
          semLegendas(event.target);
          event.target.setPlaybackQuality('small');
          const iframe = event.target.getIframe();
          iframe.setAttribute('tabindex', '-1');
          iframe.setAttribute('aria-hidden', 'true');
          iframe.setAttribute('title', 'Vídeo de fundo da música ao vivo');
          if (shouldPlayRef.current) event.target.playVideo();
          else event.target.pauseVideo();
        },
        onStateChange: (event) => {
          if (event.data === window.YT.PlayerState.PLAYING) {
            // PLAYING tardio de clipe de faixa anterior: pausa e ignora.
            if (clipTrackKeyRef.current !== trackKeyRef.current) {
              try {
                event.target.pauseVideo();
              } catch {
                // Player em transição.
              }
              return;
            }
            // Candidato com duração incompatível com a faixa real
            // (catálogo da Jukebox) não é o clipe dela: pula. Sem a
            // duração da faixa, vale a sanidade 45–780s.
            const duration = event.target.getDuration?.() || 0;
            if (
              !exactClipRef.current &&
              !durationGateOffRef.current &&
              !isDurationCompatible(
                duration,
                expectedDurationRef.current,
                getCandidateScore(loadedVideoRef.current || ''),
              )
            ) {
              tryNextVideo('gate');
              return;
            }
            playingRef.current = true;
            setIsPlaying(true);
            clearLoadTimeout();
            event.target.mute();
            semLegendas(event.target);
            event.target.setPlaybackQuality('small');
            // Nasceu na batida? Se o desvio já é < 0,6s, trava o sync
            // e a transição transparente sai.
            try {
              const atual = event.target.getCurrentTime?.() || 0;
              const esperado =
                snapToBeat(
                  Math.max(0, getTrackElapsedTime() + clock.videoOffset + clipOffsetRef.current),
                ) % (duration || 1);
              const drift = Math.abs(atual - esperado);
              setSyncDriftMs(Math.round(drift * 1000));
              if (drift <= 0.6) {
                syncLockedRef.current = true;
                setSyncLocked(true);
              }
            } catch {
              // O vigia de 1s trava em seguida.
            }
          } else if (event.data === window.YT.PlayerState.ENDED) {
            // Fim do clipe: cards de cortesia (YouTube) por alguns segundos.
            mostrarCards();
            // Loop só do clipe da faixa atual e dentro do tempo dela:
            // clipe de faixa anterior (ou metadado travado além da
            // duração) não repete — pausa e o fundo de reserva assume.
            const elapsed = getTrackElapsedTime();
            const stale =
              expectedDurationRef.current > 0 && elapsed > expectedDurationRef.current + 25;
            if (
              clipTrackKeyRef.current !== trackKeyRef.current ||
              stale ||
              !shouldPlayRef.current
            ) {
              try {
                event.target.pauseVideo();
              } catch {
                // Player em transição.
              }
              playingRef.current = false;
              setIsPlaying(false);
              if (stale) setFailed(true);
              return;
            }
            event.target.seekTo(0, true);
            event.target.playVideo();
          } else if (event.data === window.YT.PlayerState.PAUSED) {
            playingRef.current = false;
            setIsPlaying(false);
          } else if (
            (event.data === window.YT.PlayerState.CUED ||
              event.data === window.YT.PlayerState.UNSTARTED) &&
            shouldPlayRef.current &&
            loadedVideoRef.current
          ) {
            // Alguns embeds bloqueados não disparam erro: ficam parados em
            // CUED/UNSTARTED. Damos uma chance curta e partimos ao próximo.
            event.target.playVideo();
            armLoadTimeout(loadedVideoRef.current, 8000);
          }
        },
        onError: (event) => {
          console.warn('[HERO VIDEO] embed error', event.data);
          tryNextVideo('error');
        },
      },
    });

    playerRef.current = player;
  }, [apiReady, allowed, activeVideoId, clearLoadTimeout, tryNextVideo, armLoadTimeout, mostrarCards]);

  // Troca o vídeo quando a faixa muda; candidatos bloqueados caem para o próximo.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady || !activeVideoId) return;

    if (loadedVideoRef.current === activeVideoId) {
      if (shouldPlay) {
        player.mute();
        player.playVideo();
        armLoadTimeout(activeVideoId);
      }
      return;
    }

    loadedVideoRef.current = activeVideoId;
    setIsPlaying(false);
    playingRef.current = false;
    player.mute();

    // Seek além do fim do clipe trava alguns embeds em ENDED/CUED:
    // com a duração da faixa conhecida, o início gira dentro dela.
    // Nasce encaixado numa batida da grade (marcadores de ritmo).
    let startSeconds = Math.max(
      0,
      Math.floor(
        snapToBeat(getTrackElapsedTime() + clock.videoOffset + clipOffsetRef.current),
      ),
    );
    const trackDuration = expectedDurationRef.current;
    if (trackDuration > 0 && startSeconds >= trackDuration) {
      startSeconds = startSeconds % trackDuration;
    }
    if (shouldPlayRef.current) {
      player.loadVideoById({ videoId: activeVideoId, startSeconds, suggestedQuality: 'small' });
      armLoadTimeout(activeVideoId);
    } else {
      player.cueVideoById({ videoId: activeVideoId, startSeconds, suggestedQuality: 'small' });
    }
  }, [activeVideoId, playerReady, shouldPlay, reloadNonce, getTrackElapsedTime, clock.videoOffset, armLoadTimeout]);

  // Pausa fora da tela/aba oculta e retoma quando o hero volta a ser visível.
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerReady) return;

    if (shouldPlay) {
      player.mute();
      player.playVideo();
      if (activeVideoId) armLoadTimeout(activeVideoId);
    } else {
      player.pauseVideo();
      clearLoadTimeout();
    }
  }, [shouldPlay, playerReady, activeVideoId, armLoadTimeout, clearLoadTimeout]);

  // Vigia do clipe: se a faixa está no ar, o hero visível e nenhum
  // clipe tocando, recupera sozinho — refaz a busca quando a fila
  // está vazia/falhou, ou manda tocar de novo quando há candidato.
  // Sem isto, uma demora de rede na troca de faixa deixava o hero
  // só no logo até a próxima música (Julio, 2026-12-18).
  useEffect(() => {
    if (!allowed || !trackKey || !documentVisible || !heroVisible) return;
    const id = window.setInterval(() => {
      if (playingRef.current) return;
      if (queueRef.current.length === 0) {
        setSearchRetry((n) => n + 1);
        return;
      }
      if (failed) {
        // Refaz a resolução da faixa (exato bloqueado é pulado e a
        // busca monta candidatos novos) em vez de recarregar a
        // mesma fila que já falhou.
        setSearchRetry((n) => n + 1);
        return;
      }
      const player = playerRef.current;
      if (player && playerReady && loadedVideoRef.current) {
        try {
          player.mute();
          player.playVideo();
        } catch {
          // O próximo ciclo do vigia tenta de novo.
        }
        armLoadTimeout(loadedVideoRef.current);
      }
    }, 30000); // sem pressa: nova tentativa de clipe so a cada 30s
    return () => window.clearInterval(id);
  }, [allowed, trackKey, documentVisible, heroVisible, failed, playerReady, armLoadTimeout]);

  // Sincronização por ritmo: o clipe nasce encaixado numa batida
  // (startSeconds pelo tempo decorrido + offset + grade de batidas).
  // Calibra NA ENTRADA e guarda (Julio, 2026-12-20): nada de
  // recalibrar toda hora — micro-correções a cada 2s davam pulos e
  // excesso de informação. O vigia só confere a cada 10s e só corrige
  // deriva grande (>3s), sob a transição transparente.
  useEffect(() => {
    const timer = window.setInterval(() => {
      const player = playerRef.current;
      if (!player || !playingRef.current) return;
      try {
        // Clipe de outra faixa nunca continua: se o dono do clipe não
        // é a faixa atual, pausa e esconde na hora.
        if (clipTrackKeyRef.current !== trackKeyRef.current) {
          player.pauseVideo();
          playingRef.current = false;
          setIsPlaying(false);
          return;
        }
        if (!shouldPlayRef.current) return;
        const duration = player.getDuration?.() || 0;
        const current = player.getCurrentTime?.() || 0;
        if (!duration || duration <= 0) return;
        const elapsed = getTrackElapsedTime();
        // Metadado travado: a faixa já passou da duração dela faz
        // tempo — o clipe não loopa esperando; o fundo assume.
        if (expectedDurationRef.current > 0 && elapsed > expectedDurationRef.current + 25) {
          player.pauseVideo();
          playingRef.current = false;
          setIsPlaying(false);
          setFailed(true);
          return;
        }
        const expected = snapToBeat(
          Math.max(0, elapsed + clock.videoOffset + clipOffsetRef.current),
        );
        const expectedInVideo = expected % duration;
        const drift = Math.abs(current - expectedInVideo);
        setSyncDriftMs(Math.round(drift * 1000));
        const limite = 3; // calibra na entrada; só deriva grande corrige
        if (drift > limite && Date.now() >= seekCooldownUntilRef.current) {
          // Correção sob a transição transparente (pulso breve).
          if (syncLockedRef.current) {
            syncLockedRef.current = false;
            setSyncLocked(false);
            setSyncPulse(true);
            window.setTimeout(() => setSyncPulse(false), 900);
          }
          player.seekTo(expectedInVideo, true);
          seekCooldownUntilRef.current = Date.now() + 2500;
        } else if (!syncLockedRef.current && drift <= 3) {
          syncLockedRef.current = true;
          setSyncLocked(true);
          setSyncPulse(false);
        }
      } catch {
        // Player em transição: a próxima checagem corrige.
      }
    }, 10000);
    return () => window.clearInterval(timer);
    // snapToBeat lê ritmoRef (ref estável); sem dependência extra.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [getTrackElapsedTime, clock.videoOffset]);

  useEffect(() => {
    return () => {
      clearLoadTimeout();
      try {
        playerRef.current?.destroy();
      } catch {
        // Destruição é só limpeza; a página já está saindo.
      }
      playerRef.current = null;
    };
  }, [clearLoadTimeout]);

  const frameStyle = useMemo(() => {
    const width = size.width || window.innerWidth;
    const height = size.height || window.innerHeight;
    const aspect = clipAspect > 0.5 ? clipAspect : 16 / 9;
    // Clipe INTEIRO sempre (Julio, 2026-12-19 18:33): contain na area
    // util acima da barra do player (72px + folga), sem cortar nada do
    // original — vale para 4:3 e 16:9. O espaco que sobra e preenchido
    // pelo fundo desfocado do proprio clipe (camada abaixo), sem barras
    // pretas secas. Pensado para tela cheia (sem barra de navegacao).
    const rail = width >= 1024 ? 72 : 0;
    const usableW = Math.max(280, width - rail - 24);
    const usableH = Math.max(200, height - 72 - 24);
    let frameWidth = usableW;
    let frameHeight = usableW / aspect;
    if (frameHeight > usableH) {
      frameHeight = usableH;
      frameWidth = usableH * aspect;
    }
    return {
      width: `${Math.ceil(frameWidth)}px`,
      height: `${Math.ceil(frameHeight)}px`,
      left: `calc(50% + ${rail / 2}px)`,
      top: 'calc(50% - 36px)',
    };
  }, [size, clipAspect]);

  return (
    <>
      <div
        ref={wrapRef}
        aria-hidden="true"
        data-hero-video-id={activeVideoId || ''}
        data-hero-video-playing={isPlaying ? 'true' : 'false'}
        data-hero-bumper={bumperActive ? 'true' : 'false'}
        data-sync-state={syncPulse ? 'pulse' : syncLocked ? 'locked' : 'syncing'}
        data-sync-drift-ms={syncDriftMs}
        data-sync-bpm={ritmoRef.current.bpm || 0}
        data-hero-fit="contain"
        className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
      >
        {/* Sem clipe: loop preto com o logo respirando (Fire Blast 2027) */}
        {allowed && (
          <video
            ref={loopVideoRef}
            src={`${import.meta.env.BASE_URL}videos/loop-sem-clipe.mp4`}
            poster={`${import.meta.env.BASE_URL}videos/bumper-poster.jpg`}
            muted
            loop
            playsInline
            preload="auto"
            onCanPlay={(event) => {
              if (documentVisible && heroVisible) {
                void event.currentTarget.play().catch(() => undefined);
              }
            }}
            className="absolute inset-0 h-full w-full object-contain"
            style={{
              // Sem clipe padrão: a arte do álbum manda (Julio,
              // 2026-12-20 — "só a arte do álbum, bem bonita, a mais
              // bonita"). O loop da casa só aparece quando a faixa
              // não tem capa nenhuma.
              opacity: !isPlaying && !albumArt ? 1 : 0,
              transition: 'opacity 500ms ease',
              WebkitMaskImage:
                'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 82%)',
              maskImage:
                'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 82%)',
            }}
          />
        )}
        {/* Sem clipe tocando: capa do álbum da faixa (Julio, 2026-12-19).
            Fundo desfocado da própria capa + capa nítida ao centro com
            zoom lento — nunca só o logo parado. Some com fade quando o
            clipe entra. */}
        {allowed && albumArt && (
          <div
            className="absolute inset-0"
            style={{
              // Sem clipe padrão: a arte do álbum é a estrela (Julio,
              // 2026-12-20). Fundo desfocado da própria arte, arte
              // nítida grande ao centro com zoom lento, brilho que
              // varre devagar e reflexo embaixo — a mais bonita.
              opacity: !isPlaying ? 1 : 0,
              transition: 'opacity 900ms ease',
            }}
          >
            <img
              src={albumArt}
              alt=""
              className="absolute inset-0 h-full w-full scale-110 object-cover"
              style={{ filter: 'blur(22px) brightness(0.5) saturate(1.25)' }}
            />
            <div
              className="hero-cover-zoom absolute left-1/2 top-1/2"
              style={{
                width: 'min(52vmin, 460px)',
                height: 'min(52vmin, 460px)',
                transform: 'translate(-50%, -54%)',
              }}
            >
              <img
                src={albumArt}
                alt=""
                className="h-full w-full rounded-2xl object-cover"
                style={{
                  boxShadow: '0 30px 80px rgba(0,0,0,.65), 0 0 0 1px rgba(255,255,255,.08), 0 0 60px rgba(255,255,255,.06)',
                }}
              />
              <div
                className="hero-cover-shine pointer-events-none absolute inset-0 rounded-2xl"
                style={{
                  background:
                    'linear-gradient(115deg, transparent 30%, rgba(255,255,255,.14) 48%, transparent 62%)',
                  backgroundSize: '250% 250%',
                }}
              />
              <img
                src={albumArt}
                alt=""
                aria-hidden="true"
                className="pointer-events-none absolute left-0 top-full h-[38%] w-full rounded-2xl object-cover"
                style={{
                  transform: 'scaleY(-1)',
                  opacity: 0.22,
                  maskImage: 'linear-gradient(to top, black 0%, transparent 75%)',
                  WebkitMaskImage: 'linear-gradient(to top, black 0%, transparent 75%)',
                  filter: 'blur(2px)',
                }}
              />
            </div>
            <style>{`@keyframes heroCoverZoom{0%{transform:translate(-50%,-54%) scale(1)}100%{transform:translate(-50%,-54%) scale(1.06)}}.hero-cover-zoom{animation:heroCoverZoom 22s ease-in-out infinite alternate}@keyframes heroCoverShine{0%{background-position:120% 0}100%{background-position:-120% 0}}.hero-cover-shine{animation:heroCoverShine 9s ease-in-out infinite}`}</style>
          </div>
        )}
        {/* Fundo ambiente do clipe: o proprio clipe desfocado atras do
            quadro inteiro (preenche o espaco do contain sem barras
            pretas secas — Julio, 2026-12-19 18:33). */}
        {allowed && activeVideoId && (
          <img
            src={`https://i.ytimg.com/vi/${activeVideoId}/hqdefault.jpg`}
            alt=""
            className="absolute inset-0 h-full w-full scale-110 object-cover"
            style={{
              opacity: isPlaying ? 1 : 0,
              transition: 'opacity 900ms ease',
              filter: 'blur(28px) brightness(0.5) saturate(1.2)',
            }}
          />
        )}
        <div
          className="hero-video-frame absolute"
          style={{
            ...frameStyle,
            transform: 'translate(-50%, -50%)',
            opacity: isPlaying ? 1 : 0,
            transition: isPlaying
              ? 'opacity 700ms ease 450ms'
              : 'opacity 300ms ease',
          }}
        >
          <div ref={hostRef} className="h-full w-full" />
        </div>
        {/* Malha sobre o clipe (Julio, 2026-12-19): qualidade menor
            (240p) + malha de pontos disfarca a pixelacao e economiza
            CPU/banda. Suavizada as 18:20 a pedido do Julio (pontos
            0,46->0,20, grade 3px->5px, scanlines 0,16->0,05): quase
            invisivel a olho nu, so disfarcando a baixa resolucao. */}
        <div
          className="absolute inset-0"
          style={{
            opacity: isPlaying ? 1 : 0,
            transition: 'opacity 900ms ease',
            backgroundImage:
              'radial-gradient(rgba(0,0,0,0.10) 1px, transparent 1.4px), repeating-linear-gradient(0deg, rgba(0,0,0,0.02) 0 1px, transparent 1px 6px)',
            backgroundSize: '6px 6px, 100% 6px',
          }}
        />
        {/* Transição sincronizando: bumper Fire Blast POR CIMA do vídeo
            com transparência enquanto o sync por ritmo trava; travado,
            sai com fade. Pulso breve (0,45) cobre correções de deriva. */}
        {allowed && (
          <video
            ref={bumperVideoRef}
            src={`${import.meta.env.BASE_URL}videos/bumper-entre-musicas.mp4`}
            poster={`${import.meta.env.BASE_URL}videos/bumper-poster.jpg`}
            muted
            playsInline
            preload="auto"
            onCanPlay={(event) => {
              // Se o play inicial foi recusado (autoplay), tenta de novo
              // quando o vídeo estiver pronto e o bumper ainda ativo.
              if (bumperActive && event.currentTarget.paused) {
                void event.currentTarget.play().catch(() => undefined);
              }
            }}
            onEnded={(event) => {
              // Sync ainda não travou: o bumper gira até travar/failsafe.
              if (bumperActive) {
                event.currentTarget.currentTime = 0;
                void event.currentTarget.play().catch(() => undefined);
              }
            }}
            className="absolute inset-0 h-full w-full object-contain"
            style={{
              opacity: 0,
              transition: 'opacity 400ms ease',
              WebkitMaskImage:
                'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 82%)',
              maskImage:
                'radial-gradient(ellipse 72% 72% at 50% 50%, black 58%, transparent 82%)',
            }}
          />
        )}
      </div>

      {/* Sem plaquinha com o nome da faixa: a barra fixa do player já
          mostra "AO VIVO artista — título". Repetir aqui é redundante
          (Julio, 2026-12-18). */}

      {/* Clique no vídeo → YouTube original (Julio, 2026-12-19 18:22):
          só no modo só-vídeo (texto recolhido). Com o texto visível,
          nenhum redirecionamento — a navegação fica intacta. */}
      {recolhido && activeVideoId && (
        <a
          href={`https://www.youtube.com/watch?v=${activeVideoId}`}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Abrir o vídeo original no YouTube"
          className="absolute inset-0 z-[3] cursor-pointer"
        />
      )}

      {/* Crédito de cortesia ao YouTube (retribuímos com link de volta) */}
      {isPlaying && activeVideoId && (
        <a
          href={`https://www.youtube.com/watch?v=${activeVideoId}`}
          target="_blank"
          rel="noopener noreferrer"
          className="absolute bottom-3 right-3 z-[4] rounded-full bg-black/50 px-2.5 py-1 text-[11px] font-medium text-white/85 backdrop-blur-sm transition hover:bg-black/70 hover:text-white"
        >
          Vídeo via YouTube · Ver original ↗
        </a>
      )}

      {/* Cards de fim de clipe (estilo tela final do YouTube) */}
      {showCards && activeVideoId && (
        <div className="absolute inset-x-0 bottom-[84px] z-[5] flex justify-center px-3">
          <div className="flex max-w-full gap-2 overflow-x-auto pb-1">
            <a
              href={`https://www.youtube.com/watch?v=${activeVideoId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-40 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/70 backdrop-blur-md transition hover:border-white/40"
            >
              <img
                src={`https://i.ytimg.com/vi/${activeVideoId}/mqdefault.jpg`}
                alt=""
                className="h-[72px] w-full object-cover"
                loading="lazy"
              />
              <span className="block px-2 py-1.5 text-[11px] font-semibold leading-tight text-white">
                {artist && title ? `${artist} — ${title}` : 'Este clipe'} ↗
              </span>
              <span className="block px-2 pb-2 text-[10px] leading-tight text-white/60">
                Assistir no YouTube
              </span>
            </a>
            {relacionado && (
              <a
                href={`https://www.youtube.com/watch?v=${relacionado.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="w-40 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/70 backdrop-blur-md transition hover:border-white/40"
              >
                <img
                  src={`https://i.ytimg.com/vi/${relacionado.id}/mqdefault.jpg`}
                  alt=""
                  className="h-[72px] w-full object-cover"
                  loading="lazy"
                />
                <span className="block px-2 py-1.5 text-[11px] font-semibold leading-tight text-white">
                  {relacionado.rotulo} ↗
                </span>
                <span className="block px-2 pb-2 text-[10px] leading-tight text-white/60">
                  Clipe aprovado da casa
                </span>
              </a>
            )}
            <a
              href="https://www.youtube.com/@radiotatuapefm"
              target="_blank"
              rel="noopener noreferrer"
              className="w-40 shrink-0 overflow-hidden rounded-xl border border-white/15 bg-black/70 backdrop-blur-md transition hover:border-white/40"
            >
              <span className="flex h-[72px] w-full items-center justify-center bg-gradient-to-br from-red-700/70 to-black text-2xl">
                ▶
              </span>
              <span className="block px-2 py-1.5 text-[11px] font-semibold leading-tight text-white">
                @radiotatuapefm ↗
              </span>
              <span className="block px-2 pb-2 text-[10px] leading-tight text-white/60">
                Laboratório de Ouvintes
              </span>
            </a>
          </div>
        </div>
      )}
    </>
  );
}
