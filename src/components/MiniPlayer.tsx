import { Play, Pause, Volume2, VolumeX, RotateCw, Music } from 'lucide-react';
import { usePlayer } from '@/context/PlayerContext';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { useViewportTier, useMinWidth } from '@/hooks/useViewportTier';
import { RADIO } from '@/data/site';
import Equalizer from './Equalizer';

interface MiniPlayerProps {
  onExpand: () => void;
}

/**
 * Barra fixa do player (parte de baixo).
 *
 * ESTABILIDADE (pedido do Julio, 2026-12-17: "está redimensionando
 * sozinho, não pode"): a barra tem altura e largura FIXAS em qualquer
 * estado — play/pause, conectando, ao vivo, offline, troca de música
 * com título curto ou longo. Nada aqui mede texto em JavaScript nem
 * rola texto (marquee): o título é 1 linha com reticências via CSS
 * (truncate), o selo de status tem largura reservada e todos os
 * botões têm tamanho fixo com shrink-0. Só o ícone/texto interno
 * muda; a caixa nunca muda.
 */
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

  // Layout pelo tamanho da tela (só muda ao girar/redimensionar a tela,
  // nunca por mudança de estado do player ou da música).
  const tier = useViewportTier();
  const showVolume = useMinWidth(600);
  const showEqualizer = tier === 'md' || tier === 'lg';

  const statusLabel = isConnecting ? 'Conectando…' : isOffline ? 'Offline' : 'Ao Vivo';

  function goToRequests() {
    document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 overflow-hidden border-t border-white/10 bg-rock-graphite/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.55)] backdrop-blur-md lg:left-[72px]">
      {/* Indicador de conexão: faixa estática (só opacidade pulsa).
          Sem deslocamento horizontal — nada se mexe na barra. */}
      {isConnecting && (
        <div
          aria-hidden="true"
          className="absolute left-0 top-0 h-0.5 w-full animate-pulse bg-rock-red/80"
        />
      )}

      {/* Altura FIXA: 64px no celular, 72px a partir de sm.
          min/max travam qualquer tentativa de crescer/encolher. */}
      <div className="container-rock flex h-16 max-h-16 min-h-16 items-center gap-3 overflow-hidden sm:h-[72px] sm:max-h-[72px] sm:min-h-[72px]">
        <button
          onClick={onExpand}
          className="flex h-full min-w-0 flex-1 items-center gap-3 overflow-hidden text-left"
          aria-label={`Abrir player completo — tocando agora: ${songLabel}`}
        >
          <span
            aria-hidden="true"
            className={`h-2.5 w-2.5 shrink-0 rounded-full ${
              isPlaying ? 'animate-pulse bg-rock-red' : isOffline ? 'bg-white/30' : 'bg-rock-gold'
            }`}
          />
          <div className="flex min-w-0 flex-1 flex-col justify-center overflow-hidden">
            {/* Selo de status com largura reservada: "Conectando…",
                "Offline" e "Ao Vivo" ocupam sempre a mesma caixa. */}
            <p className="h-5 w-[132px] max-w-full truncate font-condensed text-sm font-semibold uppercase leading-5 tracking-wider text-white">
              {statusLabel}
            </p>
            {/* Título: 1 linha, reticências via CSS. Título curto ou
                longo, a linha tem sempre a mesma altura e largura. */}
            <p
              title={songLabel}
              className="h-5 truncate font-condensed text-sm leading-5 tracking-wide text-white/70"
            >
              {songLabel}
            </p>
          </div>
          {showEqualizer && (
            <span className="flex h-5 w-[26px] shrink-0 items-center justify-center overflow-hidden">
              <Equalizer active={isPlaying} bars={4} className="h-5 w-[26px]" />
            </span>
          )}
        </button>

        {/* Pedir música (Jukebox) — largura fixa por faixa de tela:
            xs: só ícone (44px) · sm: "Pedir" (72px) · md: completo (148px) · lg: completo (168px) */}
        <button
          onClick={goToRequests}
          aria-label="Pedir música"
          className={`flex h-11 shrink-0 items-center justify-center gap-2 overflow-hidden rounded-full border border-rock-red/50 font-condensed text-sm font-semibold uppercase tracking-wider text-white transition-colors hover:bg-rock-red/15 hover:text-rock-red-bright ${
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

        {/* Volume — a partir de 600px; caixa de largura fixa, o ícone
            de mudo/volume troca sem empurrar nada. */}
        {showVolume && (
          <div
            className={`flex shrink-0 items-center justify-end gap-2 overflow-hidden ${
              tier === 'lg' ? 'w-[132px]' : 'w-[92px]'
            }`}
          >
            <button
              onClick={toggleMute}
              aria-label={muted ? 'Ativar som' : 'Silenciar'}
              className="flex h-6 w-6 shrink-0 items-center justify-center text-white/70 transition-colors hover:text-rock-red"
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
              className={`h-1 shrink-0 cursor-pointer appearance-none rounded-full bg-rock-metal ${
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

        {/* Play/Pause/Reconectar: UM botão só, sempre 44×44.
            Offline troca o ícone e a ação, nunca o tamanho. */}
        <button
          onClick={isOffline ? retry : toggle}
          aria-label={isOffline ? 'Tentar reconectar' : isPlaying ? 'Pausar' : 'Ouvir'}
          className={`flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-white transition-colors ${
            isOffline
              ? 'border border-white/20 hover:border-rock-red hover:text-rock-red'
              : 'bg-rock-red shadow-glow hover:bg-rock-red-bright'
          }`}
        >
          {isOffline ? (
            <RotateCw className="h-5 w-5" />
          ) : isConnecting ? (
            <RotateCw className="h-5 w-5 animate-spin" />
          ) : isPlaying ? (
            <Pause className="h-5 w-5" fill="currentColor" />
          ) : (
            <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
          )}
        </button>
      </div>
    </div>
  );
}
