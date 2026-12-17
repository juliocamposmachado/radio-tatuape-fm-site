import { useEffect, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, RotateCw, Music } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { useFitText } from '@/hooks/useFitText';
import { useViewportTier, useMinWidth } from '@/hooks/useViewportTier';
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

  // Layout pelo tamanho exato da tela (largura real, via matchMedia)
  const tier = useViewportTier();
  const showVolume = useMinWidth(600);
  const showEqualizer = tier === 'md' || tier === 'lg';

  // Quantos caracteres cabem na área do título neste aparelho/navegador
  const {
    containerRef,
    probeRef,
    text: fitText,
    truncated,
    fullWidth,
    availWidth,
    visibleChars,
  } = useFitText(songLabel);

  // Bônus de leitura: se o nome foi cortado, o texto rola uma vez
  // (suave, dentro da própria linha) para mostrar o nome inteiro,
  // e volta ao início. A barra não muda de tamanho em nenhum momento.
  const [marqueeOffset, setMarqueeOffset] = useState(0);
  const [marqueeDuration, setMarqueeDuration] = useState(0);
  const [showFullText, setShowFullText] = useState(false);

  useEffect(() => {
    setMarqueeOffset(0);
    setMarqueeDuration(0);
    setShowFullText(false);
    if (!truncated || fullWidth <= availWidth) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const overflow = fullWidth - availWidth + 10;
    const scrollMs = Math.max(1600, (overflow / 45) * 1000); // ~45px/s

    const t1 = window.setTimeout(() => {
      setShowFullText(true);
      setMarqueeDuration(scrollMs);
      setMarqueeOffset(-overflow);
    }, 1600);
    const t2 = window.setTimeout(() => {
      setMarqueeDuration(700);
      setMarqueeOffset(0);
    }, 1600 + scrollMs + 1400);
    const t3 = window.setTimeout(() => {
      setShowFullText(false);
      setMarqueeDuration(0);
    }, 1600 + scrollMs + 1400 + 750);

    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
    };
  }, [songLabel, truncated, fullWidth, availWidth]);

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
          aria-label={`Abrir player completo — tocando agora: ${songLabel}`}
        >
          <span
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              isPlaying ? 'animate-pulse bg-rock-red' : isOffline ? 'bg-white/30' : 'bg-rock-gold'
            }`}
          />
          <div ref={containerRef} className="min-w-0 flex-1 overflow-hidden">
            <p className="h-5 truncate font-condensed text-sm font-semibold uppercase leading-5 tracking-wider text-white">
              {isConnecting ? 'Conectando...' : isOffline ? 'Offline' : 'Ao Vivo'}
            </p>
            <p
              ref={probeRef as React.RefObject<HTMLParagraphElement>}
              title={truncated ? songLabel : undefined}
              data-fit-chars={visibleChars}
              data-truncated={truncated ? 'true' : 'false'}
              className="h-5 overflow-hidden whitespace-nowrap font-condensed text-sm leading-5 tracking-wide text-white/70"
            >
              <span
                className="inline-block will-change-transform"
                style={{
                  transform: `translateX(${marqueeOffset}px)`,
                  transitionProperty: 'transform',
                  transitionDuration: `${marqueeDuration}ms`,
                  transitionTimingFunction: 'linear',
                }}
              >
                {showFullText ? songLabel : fitText}
              </span>
            </p>
          </div>
          {showEqualizer && (
            <Equalizer active={isPlaying} bars={4} className="h-5 w-[26px] shrink-0" />
          )}
        </button>

        {/* Pedir música (Jukebox) — tamanho pelo tier da tela:
            xs: só ícone (44px) · sm: "Pedir" (72px) · md: completo (148px) · lg: completo (168px) */}
        <button
          onClick={goToRequests}
          aria-label="Pedir música"
          className={`flex h-11 shrink-0 items-center justify-center gap-2 rounded-full border border-rock-red/50 font-condensed text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-rock-red/15 hover:text-rock-red-bright active:scale-95 ${
            tier === 'xs'
              ? 'w-11'
              : tier === 'sm'
                ? 'w-[72px]'
                : tier === 'md'
                  ? 'w-[148px]'
                  : 'w-[168px]'
          }`}
        >
          <Music className="h-4 w-4 shrink-0 text-rock-red" />
          {tier === 'md' || tier === 'lg' ? (
            <span className="whitespace-nowrap">Pedir música</span>
          ) : tier === 'sm' ? (
            <span className="whitespace-nowrap">Pedir</span>
          ) : null}
        </button>

        {/* Volume — aparece a partir de 600px (compacto até 768px, completo no desktop) */}
        {showVolume && (
          <div
            className={`flex shrink-0 items-center justify-end gap-2 ${
              tier === 'lg' ? 'w-[132px]' : 'w-[92px]'
            }`}
          >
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
              className={`h-1 cursor-pointer appearance-none rounded-full bg-rock-metal ${
                tier === 'lg' ? 'w-24' : 'w-16'
              }`}
              style={{
                background: `linear-gradient(to right, #e10600 ${
                  (muted ? 0 : volume) * 100
                }%, #2a2a2a ${(muted ? 0 : volume) * 100}%)`,
              }}
            />
          </div>
        )}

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
