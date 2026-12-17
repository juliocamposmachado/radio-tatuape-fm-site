import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { STREAM_HTTP_URL } from '@/data/site';

export type PlayerStatus =
  | 'idle'
  | 'connecting'
  | 'playing'
  | 'paused'
  | 'offline'
  | 'error';

interface PlayerState {
  status: PlayerStatus;
  volume: number;
  muted: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  retry: () => void;
}

const PlayerContext = createContext<PlayerState | null>(null);

const RECONNECT_DELAY = 4000;
const MAX_RETRIES = 3;
// OFFLINE só aparece depois que as tentativas de reconexão se esgotam.
// Durante a conexão (e nas primeiras falhas), o status fica
// "connecting" — nada de piscar OFFLINE vermelho ao apertar o play.
const OFFLINE_AFTER_RETRIES = MAX_RETRIES;
// Se o stream travar sem erro (conexao pendurada), o navegador dispara
// 'stalled'/'waiting' e fica em "connecting" para sempre. Este watchdog
// forca uma reconexao se nada voltar a tocar nesse prazo.
const STALL_WATCHDOG_MS = 8000;

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [volume, setVolumeState] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const retryCount = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wantPlay = useRef(false);

  // Playback direto do servidor proprio (Icecast via Funnel). Sem proxy:
  // o audio nao pede CORS (sem crossOrigin), entao o navegador toca direto.
  const sourceUrl = STREAM_HTTP_URL;

  // Initialise the audio element once.
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    // Sem crossOrigin: o Icecast nao manda CORS e o navegador bloquearia
    // o audio se pedissemos. Playback direto nao precisa de CORS.
    audio.removeAttribute('crossorigin');
    audioRef.current = audio;

    const armStallWatchdog = () => {
      if (!wantPlay.current) return;
      if (stallTimer.current) clearTimeout(stallTimer.current);
      stallTimer.current = setTimeout(() => {
        if (wantPlay.current) scheduleReconnect(true);
      }, STALL_WATCHDOG_MS);
    };
    const onPlaying = () => {
      retryCount.current = 0;
      if (stallTimer.current) clearTimeout(stallTimer.current);
      setStatus('playing');
    };
    const onPause = () => setStatus((s) => (s === 'playing' ? 'paused' : s));
    const onWaiting = () => {
      setStatus((s) => (s === 'playing' || s === 'connecting' ? 'connecting' : s));
      armStallWatchdog();
    };
    const onError = () => {
      // Falha transitória não vira OFFLINE na tela: segue
      // "Conectando…" enquanto houver tentativa de reconexão.
      if (wantPlay.current) {
        setStatus('connecting');
        scheduleReconnect(true);
      }
    };
    const onStalled = () => {
      setStatus((s) => (s === 'playing' ? 'connecting' : s));
      armStallWatchdog();
    };
    const onAbort = () => {
      setStatus((s) => (s === 'playing' ? 'paused' : s));
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('stalled', onStalled);
    audio.addEventListener('error', onError);
    audio.addEventListener('abort', onAbort);

    return () => {
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('stalled', onStalled);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('abort', onAbort);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (stallTimer.current) clearTimeout(stallTimer.current);
    };
  }, []);

  // Keep volume / muted in sync with the element.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  function scheduleReconnect(force = false) {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    if (retryCount.current >= OFFLINE_AFTER_RETRIES) {
      // Só agora, com as tentativas esgotadas, a falha é real:
      // aí sim a tela pode mostrar OFFLINE / erro de conexão.
      if (wantPlay.current) setStatus('error');
      return;
    }
    reconnectTimer.current = setTimeout(() => {
      retryCount.current += 1;
      doPlay(force);
    }, RECONNECT_DELAY);
  }

  function doPlay(force = false) {
    const audio = audioRef.current;
    if (!audio) return;

    // Re-arm the source on each play attempt so a dropped connection reconnects cleanly.
    // force=true tambem recarrega a fonte: numa conexao pendurada, so chamar
    // play() de novo nao reconecta — e preciso load() para abrir outra.
    const url = sourceUrl;
    if (force || !audio.src || audio.src === '' || audio.src === window.location.href) {
      audio.src = url;
      audio.load();
    } else if (audio.src !== url) {
      audio.src = url;
    }

    setStatus('connecting');
    audio.play().catch((err: unknown) => {
      // AbortError = play interrompido por load()/pause() — não é
      // falha de conexão e nunca deve piscar OFFLINE.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (wantPlay.current) {
        setStatus('connecting');
        scheduleReconnect(true);
      }
    });
  }

  function play() {
    if (status === 'playing') return;
    wantPlay.current = true;
    retryCount.current = 0;
    doPlay();
  }

  function pause() {
    const audio = audioRef.current;
    if (!audio) return;
    wantPlay.current = false;
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    if (stallTimer.current) clearTimeout(stallTimer.current);
    audio.pause();
    setStatus('paused');
  }

  function toggle() {
    if (status === 'playing') pause();
    else play();
  }

  function setVolume(v: number) {
    setVolumeState(Math.min(1, Math.max(0, v)));
    if (v > 0 && muted) setMuted(false);
  }

  function toggleMute() {
    setMuted((m) => !m);
  }

  function retry() {
    wantPlay.current = true;
    retryCount.current = 0;
    doPlay(true);
  }

  const value: PlayerState = {
    status,
    volume,
    muted,
    play,
    pause,
    toggle,
    setVolume,
    toggleMute,
    retry,
  };

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerState {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within a PlayerProvider');
  return ctx;
}
