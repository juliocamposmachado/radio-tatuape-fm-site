import { Play, Pause, Volume2, VolumeX, RotateCw, Music } from 'lucide-react';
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

  function goToRequests() {
    document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 overflow-hidden border-t border-white/10 bg-rock-graphite/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.55)] backdrop-blur-md lg:left-[72px]">
      {isConnecting && (
        <div className="absolute left-0 top-0 h-0.5 w-full overflow-hidden">
          <div className="h-full w-1/3 animate-marquee bg-rock-red" />
        </div>
      )}

      {/* Altura FIXA: a barra nunca cresce/encolhe quando a música muda */}
      <div className="container-rock flex h-16 items-center gap-3 sm:h-[72px]">
        <button
          onClick={onExpand}
          className="flex h-full min-w-0 flex-1 items-center gap-3 overflow-hidden text-left"
          aria-label="Abrir player completo"
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              isPlaying ? 'animate-pulse bg-rock-red' : isOffline ? 'bg-white/30' : 'bg-rock-gold'
            }`}
          />
          <div className="min-w-0 flex-1 overflow-hidden">
            <p className="h-5 truncate font-condensed text-sm font-semibold uppercase leading-5 tracking-wider text-white">
              {isConnecting ? 'Conectando...' : isOffline ? 'Offline' : 'Ao Vivo'}
            </p>
            <p className="h-5 truncate font-condensed text-sm leading-5 tracking-wide text-white/70">
              {songLabel}
            </p>
          </div>
          <Equalizer active={isPlaying} bars={4} className="hidden h-5 w-[26px] shrink-0 sm:flex" />
        </button>

        {/* Pedir música (Jukebox) — largura fixa, não se move com o título */}
        <button
          onClick={goToRequests}
          aria-label="Pedir música"
          className="flex h-11 w-[92px] shrink-0 items-center justify-center gap-2 rounded-full border border-rock-red/50 font-condensed text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-rock-red/15 hover:text-rock-red-bright active:scale-95 sm:w-[168px]"
        >
          <Music className="h-4 w-4 shrink-0 text-rock-red" />
          <span className="hidden sm:inline">Pedir música</span>
          <span className="sm:hidden">Pedir</span>
        </button>

        {/* Volume — desktop only, largura fixa */}
        <div className="hidden w-[132px] shrink-0 items-center justify-end gap-2 md:flex">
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
