import { useEffect, useRef, useState } from 'react';
import { MoonStar, Play, Pause, Volume2, VolumeX, Volume1, RotateCw, Radio, Music2, Users, Gauge, SlidersHorizontal } from 'lucide-react';
import { usePlayer, type PlayerStatus } from '@/context/PlayerContext';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { RADIO } from '@/data/site';
import Equalizer from './Equalizer';
import MediaSessionBridge from '@/components/MediaSessionBridge';
import InstallAppButton from '@/components/InstallAppButton';

const STATUS_LABEL: Record<PlayerStatus, string> = {
  idle: 'Pronto para tocar',
  connecting: 'Conectando…',
  playing: 'Tocando agora',
  paused: 'Pausado',
  offline: 'Transmissão offline',
  error: 'Erro de conexão',
};

export default function RadioPlayer() {
  const { status, volume, muted, toggle, setVolume, toggleMute, retry, openSetup } = usePlayer();
  const { metadata, albumArt, loading } = useRadioStatus();
  // Antes da primeira resposta do status, nada de OFFLINE: é
  // "Conectando…". OFFLINE só com resposta real de transmissão fora.
  const statusKnown = !loading || metadata.updatedAt > 0;
  const liveLabel = metadata.online ? 'Ao Vivo' : statusKnown ? 'Offline' : 'Conectando…';
  const isPlaying = status === 'playing';
  const isConnecting = status === 'connecting';
  const isOffline = status === 'offline' || status === 'error';

  const current = parseSong(metadata.currentSong);
  // A primeira do historico pode ser a faixa atual (historico local recem-semeado).
  const previousRaw = (metadata.history || []).find((h) => h && h !== metadata.currentSong) || '';
  const previous = parseSong(previousRaw);
  const hasCurrent = Boolean(current.artist || current.title);
  const hasPrevious = Boolean(previous.artist || previous.title);

  // Timer para dormir: pausa sozinho depois dos minutos escolhidos.
  const [sleepSeconds, setSleepSeconds] = useState(0);
  const sleepArmedRef = useRef(false);

  useEffect(() => {
    if (sleepSeconds <= 0) return;
    sleepArmedRef.current = true;
    const id = setInterval(() => {
      setSleepSeconds((s) => {
        if (s <= 1) {
          clearInterval(id);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [sleepSeconds > 0]);

  useEffect(() => {
    if (sleepSeconds === 0 && sleepArmedRef.current) {
      sleepArmedRef.current = false;
      if (status === 'playing' || status === 'connecting') toggle();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleepSeconds]);

  const sleepLabel = `${Math.floor(sleepSeconds / 60)}:${String(sleepSeconds % 60).padStart(2, '0')}`;

  // Atalhos: Espaço = play/pause, M = mudo (fora de campos de texto).
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select, [contenteditable]')) return;
      if (e.code === 'Space' && target?.tagName !== 'BUTTON') {
        e.preventDefault();
        toggle();
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggle, toggleMute]);

  return (
    <div
      id="radio"
      className="relative overflow-hidden rounded-3xl border border-rock-red/25 bg-gradient-to-b from-rock-steel via-rock-graphite to-rock-black p-6 shadow-[0_0_60px_rgba(225,6,0,0.18),0_20px_50px_rgba(0,0,0,0.7)] before:pointer-events-none before:absolute before:inset-x-10 before:top-0 before:h-px before:bg-gradient-to-r before:from-transparent before:via-rock-red/70 before:to-transparent sm:p-10"
    >
      <MediaSessionBridge currentSong={metadata.currentSong} cover={albumArt} />
      <div className="texture-noise pointer-events-none absolute inset-0 opacity-[0.04]" />
      {/* Decorative vinyl */}
      <div className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full border border-white/5 opacity-20 sm:h-80 sm:w-80">
        <div className="absolute inset-4 rounded-full border border-white/5" />
        <div className="absolute inset-10 rounded-full border border-white/5" />
        <div className="absolute inset-20 rounded-full border border-white/5" />
      </div>

      <div className="relative flex flex-col items-center gap-6 text-center">
        {/* Live badge */}
        <div className="flex items-center gap-2 rounded-full border border-rock-red/40 bg-rock-red/10 px-4 py-1.5">
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full bg-rock-red ${
              metadata.online || !statusKnown ? 'animate-pulse' : ''
            }`}
          />
          <span className="w-[118px] truncate text-center font-condensed text-sm font-semibold uppercase tracking-[0.25em] text-rock-red-bright">
            {liveLabel}
          </span>
        </div>

        {/* Station identity */}
        <div className="flex flex-col items-center">
          <div className="relative mb-5 flex h-28 w-28 items-center justify-center rounded-full border-4 border-rock-metal bg-rock-black p-1.5 shadow-[0_0_45px_rgba(225,6,0,0.45)] sm:h-40 sm:w-40">
            <span className="absolute inset-1 animate-pulseGlow rounded-full border border-rock-red/60" />
            <img
              src={import.meta.env.BASE_URL + 'logo_site_radio_tatuape_fm_.png'}
              alt="Logo da Rádio Tatuapé FM"
              className="relative h-full w-full rounded-full object-contain"
            />
          </div>
          <h2 className="font-display text-4xl tracking-wide text-white sm:text-5xl md:text-6xl">
            {RADIO.name}
          </h2>
          <p className="mt-2 font-condensed text-base text-white/60 sm:text-lg">
            {RADIO.slogan}
          </p>
        </div>

        {/* Now playing state */}
        <div className="flex min-h-[2.5rem] items-center gap-3">
          <Equalizer active={isPlaying} bars={9} className="h-8" />
          <span className="font-condensed text-lg uppercase tracking-wider text-white/80">
            {STATUS_LABEL[status]}
          </span>
        </div>

        {/* Stream stats */}
        {metadata.online && (
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-1 font-condensed text-sm uppercase tracking-wider text-white/50">
            <span className="flex items-center gap-1.5">
              <Users className="h-4 w-4 text-rock-red" />
              {metadata.listeners} ouvintes
            </span>
            <span className="flex items-center gap-1.5">
              <Gauge className="h-4 w-4 text-rock-gold" />
              {metadata.bitrate || 128} kbps
            </span>
          </div>
        )}

        {/* Live metadata: now playing + previous */}
        {metadata.online && (
          <div className="w-full max-w-md space-y-4">
            {/* Current song */}
            <div className="flex items-center gap-4 rounded-2xl border border-rock-red/20 bg-rock-black/50 p-4 text-left shadow-glow">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border-2 border-rock-red/40 bg-rock-black shadow-glow sm:h-24 sm:w-24">
                {albumArt ? (
                  <img src={albumArt} alt={current.artist || ''} className="h-full w-full object-cover" loading="lazy" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center">
                    <Music2 className="h-8 w-8 text-rock-red/50" />
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-condensed text-xs uppercase tracking-[0.2em] text-rock-red-bright">
                  🎵 Tocando Agora
                </p>
                {hasCurrent ? (
                  <>
                    <p className="truncate font-display text-2xl tracking-wide text-white sm:text-3xl">
                      {current.artist || 'Artista desconhecido'}
                    </p>
                    <p className="truncate font-condensed text-lg text-rock-gold">
                      {current.title || metadata.currentSong}
                    </p>
                  </>
                ) : (
                  <p className="font-condensed text-sm text-white/50">
                    Informação da música indisponível
                  </p>
                )}
              </div>
            </div>

            {/* Previous song */}
            <div className="flex items-center gap-4 rounded-2xl border border-white/5 bg-rock-black/20 p-4 text-left">
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-rock-black sm:h-24 sm:w-24">
                <span className="text-2xl">⏮</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-condensed text-xs uppercase tracking-[0.2em] text-white/50">
                  Tocada Anteriormente
                </p>
                {hasPrevious ? (
                  <>
                    <p className="truncate font-condensed text-lg text-white/80">
                      {previous.artist || ''}
                    </p>
                    <p className="truncate font-condensed text-sm text-white/60">
                      {previous.title || previousRaw}
                    </p>
                  </>
                ) : (
                  <p className="font-condensed text-sm text-white/40">
                    Nenhuma música anterior registrada
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {isPlaying && !metadata.online && (
          <p className="font-condensed text-sm text-rock-gold">
            🎵 Você está ouvindo a Rádio Tatuapé FM
          </p>
        )}

        {/* Big circular play button */}
        <button
          onClick={toggle}
          aria-label={isPlaying ? 'Pausar' : 'Ouvir agora'}
          className={`relative flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-br from-rock-red-bright to-rock-red-dark text-white shadow-glow-lg transition-all duration-300 hover:scale-105 active:scale-95 sm:h-32 sm:w-32 ${
            isPlaying ? 'animate-pulseGlow' : ''
          }`}
        >
          <span className="absolute inset-2 rounded-full border border-white/20" />
          {isConnecting ? (
            <RotateCw className="h-10 w-10 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-12 w-12" fill="currentColor" />
          ) : (
            <Play className="ml-1 h-12 w-12" fill="currentColor" />
          )}
        </button>

        <p className="font-condensed text-sm uppercase tracking-[0.3em] text-white/50">
          {isPlaying ? 'Pausar' : isConnecting ? 'Conectando' : 'Ouvir Agora'}
        </p>

        {/* Volume control */}
        <div className="flex w-full max-w-sm items-center gap-3">
          <button
            onClick={toggleMute}
            aria-label={muted ? 'Ativar som' : 'Silenciar'}
            className="text-white/70 transition hover:text-rock-red"
          >
            {muted || volume === 0 ? (
              <VolumeX className="h-5 w-5" />
            ) : volume < 0.5 ? (
              <Volume1 className="h-5 w-5" />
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
            className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-rock-metal accent-rock-red"
            style={{
              background: `linear-gradient(to right, #e10600 ${
                (muted ? 0 : volume) * 100
              }%, #2a2a2a ${(muted ? 0 : volume) * 100}%)`,
            }}
          />
          <span className="w-9 text-right font-condensed text-sm text-white/60">
            {muted ? 'M' : `${Math.round(volume * 100)}`}
          </span>
        </div>

        <button
          onClick={() => openSetup('device')}
          data-testid="ajustar-som-player"
          className="btn-rock-ghost flex items-center gap-2 px-5 py-2 text-sm"
        >
          <SlidersHorizontal className="h-4 w-4" />
          Ajustar som
        </button>

        {/* Timer para dormir */}
        <div className="flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="flex items-center gap-1.5 font-condensed text-xs uppercase tracking-wider text-white/50">
              <MoonStar className="h-4 w-4 text-rock-gold" />
              Desligar em
            </span>
            {[15, 30, 60].map((min) => (
              <button
                key={min}
                onClick={() => setSleepSeconds(min * 60)}
                className={`rounded-full px-3 py-1.5 font-condensed text-sm transition ${
                  sleepSeconds > 0 && Math.ceil(sleepSeconds / 60) === min
                    ? 'bg-rock-red text-white shadow-glow'
                    : 'border border-white/15 text-white/70 hover:border-rock-red/50 hover:text-white'
                }`}
              >
                {min} min
              </button>
            ))}
            {sleepSeconds > 0 && (
              <button
                onClick={() => {
                  sleepArmedRef.current = false;
                  setSleepSeconds(0);
                }}
                className="rounded-full border border-white/15 px-3 py-1.5 font-condensed text-sm text-white/70 transition hover:border-rock-red/50 hover:text-white"
              >
                Cancelar
              </button>
            )}
          </div>
          {sleepSeconds > 0 && (
            <p className="font-condensed text-sm text-rock-gold">
              A rádio pausa sozinha em {sleepLabel}. Boa noite! 🌙
            </p>
          )}
          <p className="font-condensed text-xs uppercase tracking-wider text-white/30">
            Atalhos: Espaço = tocar/pausar · M = mudo
          </p>
          <InstallAppButton className="mt-2" />
        </div>

        {/* Error / offline retry */}
        {isOffline && (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-rock-red/30 bg-rock-red/5 px-6 py-4">
            <p className="flex items-center gap-2 font-condensed text-sm text-white/80">
              <Radio className="h-4 w-4 text-rock-red" />
              {status === 'error'
                ? 'Não foi possível conectar à transmissão.'
                : 'A transmissão está offline no momento.'}
            </p>
            <button
              onClick={retry}
              className="btn-rock-ghost flex items-center gap-2 text-sm"
            >
              <RotateCw className="h-4 w-4" />
              Tentar reconectar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
