import { Play, Pause, Volume2, VolumeX, RotateCw } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { RADIO } from '@/data/site';
import Equalizer from './Equalizer';

interface MiniPlayerProps {
  onExpand: () => void;
}

export default function MiniPlayer({ onExpand }: MiniPlayerProps) {
  const { status, volume, muted, toggle, toggleMute, setVolume, retry } = usePlayer();
  const { metadata } = useRadioStatus();
  const isPlaying = status === 'playing';
  const isConnecting = status === 'connecting';
  const isOffline = status === 'offline' || status === 'error';

  const current = parseSong(metadata.currentSong);
  const songLabel = metadata.online && (current.artist || current.title)
    ? `${current.artist || ''}${current.artist && current.title ? ' — ' : ''}${current.title || ''}`
    : RADIO.name;

  return (
    <div className="fixed inset-x-0 top-0 z-50 border-b border-white/10 bg-rock-graphite/95 backdrop-blur-md lg:left-[72px]">
      {isConnecting && (
        <div className="absolute left-0 top-0 h-0.5 w-full overflow-hidden">
          <div className="h-full w-1/3 animate-marquee bg-rock-red" />
        </div>
      )}

      <div className="container-rock flex items-center gap-3 py-3">
        <button
          onClick={onExpand}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
          aria-label="Abrir player completo"
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              isPlaying ? 'animate-pulse bg-rock-red' : isOffline ? 'bg-white/30' : 'bg-rock-gold'
            }`}
          />
          <div className="min-w-0">
            <p className="truncate font-condensed text-sm font-semibold uppercase tracking-wider text-white">
              {isConnecting ? 'Conectando...' : isOffline ? 'Offline' : 'Ao Vivo'}
            </p>
            <p className="truncate font-condensed text-sm tracking-wide text-white/70">
              {songLabel}
            </p>
          </div>
          <Equalizer active={isPlaying} bars={4} className="hidden h-5 sm:flex" />
        </button>

        {/* Volume — desktop only */}
        <div className="hidden items-center gap-2 md:flex">
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            className="text-white/70 transition hover:text-rock-red"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-5 w-5" />
            ) : (
              <Volume2 className="h-5 w-5" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={muted ? 0 : Math.round(volume * 100)}
            onChange={(e) => setVolume(Number(e.target.value) / 100)}
            aria-label="Volume"
            className="h-1 w-24 cursor-pointer appearance-none rounded-full bg-rock-metal"
            style={{
              background: `linear-gradient(to right, #e10600 ${
                (muted ? 0 : volume) * 100
              }%, #2a2a2a ${(muted ? 0 : volume) * 100}%)`,
            }}
          />
        </div>

        {isOffline ? (
          <button
            onClick={retry}
            aria-label="Tentar reconectar"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/20 text-white transition hover:border-rock-red hover:text-rock-red"
          >
            <RotateCw className="h-5 w-5" />
          </button>
        ) : (
          <button
            onClick={toggle}
            aria-label={isPlaying ? 'Pausar' : 'Ouvir'}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-rock-red text-white shadow-glow transition hover:bg-rock-red-bright active:scale-95"
          >
            {isConnecting ? (
              <RotateCw className="h-5 w-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="h-5 w-5" fill="currentColor" />
            ) : (
              <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
