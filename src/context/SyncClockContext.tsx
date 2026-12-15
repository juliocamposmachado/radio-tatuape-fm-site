import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  type ReactNode,
} from 'react';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { identifyTrack, type TrackInfo } from '@/utils/songTitle';

// ─── Types ─────────────────────────────────────────────────────────────

export interface SyncClockState {
  trackId: string;
  artist: string;
  title: string;
  version: string;
  track: TrackInfo | null;
  startedAt: number | null;       // performance.now() when song was detected
  pauseElapsed: number | null;     // seconds elapsed when paused
  isPlaying: boolean;
  lyricsOffset: number;            // seconds — negative delays lyrics
  videoOffset: number;             // seconds — negative delays video
}

interface SyncClockContextValue {
  clock: SyncClockState;
  getTrackElapsedTime: () => number;
  pauseSyncClock: () => void;
  resumeSyncClock: () => void;
  setLyricsOffset: (offset: number) => void;
  setVideoOffset: (offset: number) => void;
}

// ─── Helpers ───────────────────────────────────────────────────────────

function createTrackId(artist: string, title: string): string {
  return `${artist}|${title}`.toLowerCase().trim();
}

const EMPTY_CLOCK: SyncClockState = {
  trackId: '',
  artist: '',
  title: '',
  version: '',
  track: null,
  startedAt: null,
  pauseElapsed: null,
  isPlaying: false,
  lyricsOffset: 0,
  videoOffset: 0,
};

// ─── Context ──────────────────────────────────────────────────────────

const SyncClockContext = createContext<SyncClockContextValue | null>(null);

export function SyncClockProvider({ children }: { children: ReactNode }) {
  const { metadata } = useRadioStatus();
  const currentSong = metadata.currentSong;
  const online = metadata.online;

  const [clock, setClock] = useState<SyncClockState>(EMPTY_CLOCK);
  const lastTrackIdRef = useRef('');
  const clockRef = useRef<SyncClockState>(EMPTY_CLOCK);

  // Keep ref in sync for getTrackElapsedTime
  useEffect(() => {
    clockRef.current = clock;
  }, [clock]);

  // ─── Detect song change → reset master clock ───
  useEffect(() => {
    if (!currentSong) return;

    const track = identifyTrack(currentSong);
    if (!track.artist && !track.title) return;

    const trackId = createTrackId(track.artist, track.title);
    if (trackId === lastTrackIdRef.current) return; // same song — no reset

    lastTrackIdRef.current = trackId;

    if (!online) {
      console.log('[SYNC] Rádio offline — relógio não iniciado');
      return;
    }

    const now = performance.now();
    console.log('[SYNC] Nova música detectada');
    console.log('[SYNC] Track ID:', trackId);
    console.log('[SYNC] Start time:', now);
    console.log('[SYNC] Artista:', track.artist, '| Título:', track.title);

    setClock({
      trackId,
      artist: track.artist,
      title: track.title,
      version: track.version || '',
      track,
      startedAt: now,
      pauseElapsed: null,
      isPlaying: true,
      lyricsOffset: 0,
      videoOffset: 0,
    });
  }, [currentSong, online]);

  // ─── getTrackElapsedTime: master clock read ───
  const getTrackElapsedTime = useCallback((): number => {
    const c = clockRef.current;
    if (!c.startedAt || !c.isPlaying) {
      return c.pauseElapsed ?? 0;
    }
    return (performance.now() - c.startedAt) / 1000;
  }, []);

  // ─── pauseSyncClock ───
  const pauseSyncClock = useCallback(() => {
    setClock((c) => {
      if (!c.isPlaying || !c.startedAt) return c;
      const elapsed = (performance.now() - c.startedAt) / 1000;
      console.log('[SYNC] Pausado em', elapsed.toFixed(2) + 's');
      return { ...c, isPlaying: false, pauseElapsed: elapsed };
    });
  }, []);

  // ─── resumeSyncClock ───
  const resumeSyncClock = useCallback(() => {
    setClock((c) => {
      if (c.isPlaying || c.pauseElapsed === null) return c;
      const newStartedAt = performance.now() - c.pauseElapsed * 1000;
      console.log('[SYNC] Retomado em', c.pauseElapsed.toFixed(2) + 's');
      return { ...c, isPlaying: true, startedAt: newStartedAt, pauseElapsed: null };
    });
  }, []);

  // ─── offset setters ───
  const setLyricsOffset = useCallback((offset: number) => {
    setClock((c) => {
      console.log('[SYNC] Lyrics offset ajustado:', offset);
      return { ...c, lyricsOffset: offset };
    });
  }, []);

  const setVideoOffset = useCallback((offset: number) => {
    setClock((c) => {
      console.log('[SYNC] Video offset ajustado:', offset);
      return { ...c, videoOffset: offset };
    });
  }, []);

  const value: SyncClockContextValue = {
    clock,
    getTrackElapsedTime,
    pauseSyncClock,
    resumeSyncClock,
    setLyricsOffset,
    setVideoOffset,
  };

  return (
    <SyncClockContext.Provider value={value}>
      {children}
    </SyncClockContext.Provider>
  );
}

export function useSyncClock(): SyncClockContextValue {
  const ctx = useContext(SyncClockContext);
  if (!ctx) throw new Error('useSyncClock must be used within a SyncClockProvider');
  return ctx;
}
