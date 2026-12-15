import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { STREAM_HTTP_URL, STREAM_PROXY_URL, SUPABASE_ANON_KEY } from '@/data/site';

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

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  const [volume, setVolumeState] = useState(0.8);
  const [muted, setMuted] = useState(false);
  const retryCount = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Build the source URL. Prefer the Supabase stream-proxy (CORS-safe),
  // but fall back to the official Icecast HTTPS stream if the proxy env
  // isn't configured.
  const sourceUrl = useMemo(() => {
    if (STREAM_PROXY_URL && SUPABASE_ANON_KEY) {
      return STREAM_PROXY_URL;
    }
    return STREAM_HTTP_URL;
  }, []);

  const isProxy = sourceUrl === STREAM_PROXY_URL;

  // Initialise the audio element once.
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    // CORS mode only through the proxy (it sends CORS headers). Direct
    // Icecast playback must not request CORS, or the browser blocks it.
    if (isProxy) {
      audio.crossOrigin = 'anonymous';
    } else {
      audio.removeAttribute('crossorigin');
    }
    audioRef.current = audio;

    const onPlaying = () => {
      retryCount.current = 0;
      setStatus('playing');
    };
    const onPause = () => setStatus((s) => (s === 'playing' ? 'paused' : s));
    const onWaiting = () => setStatus((s) => (s === 'playing' || s === 'connecting' ? 'connecting' : s));
    const onError = () => {
      setStatus('error');
      scheduleReconnect();
    };
    const onStalled = () => {
      setStatus((s) => (s === 'playing' ? 'connecting' : s));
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
    };
  }, []);

  // Keep volume / muted in sync with the element.
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = volume;
      audioRef.current.muted = muted;
    }
  }, [volume, muted]);

  function scheduleReconnect() {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    if (retryCount.current >= MAX_RETRIES) return;
    reconnectTimer.current = setTimeout(() => {
      retryCount.current += 1;
      doPlay();
    }, RECONNECT_DELAY);
  }

  function doPlay() {
    const audio = audioRef.current;
    if (!audio) return;

    // Re-arm the source on each play attempt so a dropped connection reconnects cleanly.
    // HTMLAudioElement cannot set custom headers, so the anon key is passed as a
    // query param and the edge function forwards it as the apikey header.
    const url = isProxy ? `${sourceUrl}?apikey=${encodeURIComponent(SUPABASE_ANON_KEY)}` : sourceUrl;
    if (!audio.src || audio.src === '' || audio.src === window.location.href) {
      audio.src = url;
    } else if (audio.src !== url) {
      audio.src = url;
    }

    setStatus('connecting');
    audio.play().catch(() => {
      setStatus('error');
      scheduleReconnect();
    });
  }

  function play() {
    if (status === 'playing') return;
    retryCount.current = 0;
    doPlay();
  }

  function pause() {
    const audio = audioRef.current;
    if (!audio) return;
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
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
    retryCount.current = 0;
    doPlay();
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
