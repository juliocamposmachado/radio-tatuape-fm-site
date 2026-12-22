import { Play, Pause, Volume2, VolumeX, RotateCw, SlidersHorizontal, Milestone, Clapperboard } from 'lucide-react';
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
  const { status, volume, muted, toggle, toggleMute, setVolume, retry, openSetup, roomCalibrated, openRoomCalibration } = usePlayer();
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
  const showVolume = useMinWidth(640);
  const showEqualizer = tier === 'md' || tier === 'lg';

  const statusLabel = isConnecting ? 'Conectando…' : isOffline ? 'Offline' : 'Ao Vivo';

  function goToRequests() {
    document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="fixed inset-x-0 bottom-0 z-50 max-w-[100vw] transform-gpu overflow-hidden border-t border-white/10 bg-rock-graphite/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_30px_rgba(0,0,0,0.55)] backdrop-blur-md lg:left-[72px]" >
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
      <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center gap-x-2 gap-y-2 overflow-hidden px-3 py-2 sm:h-[72px] sm:max-h-[72px] sm:min-h-[72px] sm:flex-nowrap sm:gap-3 sm:py-0 sm:pl-6 sm:pr-10 lg:pl-8 lg:pr-16">
        <button
          onClick={onExpand}
          className="order-1 flex min-w-0 flex-1 basis-[calc(100%-56px)] items-center gap-3 overflow-hidden text-left sm:order-none sm:h-full sm:basis-auto"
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

        {/* Volume — a partir de 600px; caixa de largura fixa, o ícone
            de mudo/volume troca sem empurrar nada. */}
        {showVolume && (
          <div
            className={`order-7 flex shrink-0 items-center justify-end gap-2 overflow-hidden sm:order-none ${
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

        {/* Melhorar meu som (Julio, 2026-12-21): convite visível à
            Equalização Ativa, junto aos controles. Pílula de altura
            fixa dentro da barra — o título encolhe via truncate, a
            barra nunca muda de altura nem cobre conteúdo. O fluxo
            inteiro vive no chunk lazy; aqui é só o stub. */}
        <button
          onClick={openRoomCalibration}
          aria-label={roomCalibrated ? 'Som calibrado — abrir opções de calibração do ambiente' : 'Melhorar meu som — calibrar o som para este ambiente'}
          title={roomCalibrated ? 'Som calibrado para este ambiente' : 'Melhorar meu som'}
          data-testid="melhorar-meu-som"
          className={`order-3 flex h-11 min-w-0 flex-1 shrink items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full border px-2 font-condensed text-[11px] font-semibold uppercase tracking-wide transition-colors sm:order-none sm:flex-none sm:shrink-0 sm:px-3 sm:text-sm ${
            roomCalibrated
              ? 'border-rock-gold/60 text-rock-gold hover:border-rock-gold'
              : 'border-white/25 text-white/85 hover:border-rock-gold hover:text-rock-gold'
          }`}
        >
          {roomCalibrated ? (
            <>
              <span aria-hidden="true">✓</span>
              <span className="hidden min-[420px]:inline">Som calibrado</span>
              <span className="min-[420px]:hidden">Calibrado</span>
            </>
          ) : (
            <>
              <span aria-hidden="true">🎚️</span>
              <span className="hidden min-[420px]:inline">Melhorar meu som</span>
              <span className="min-[420px]:hidden">Melhorar som</span>
            </>
          )}
        </button>

        {/* Ajustar som: botão fixo 44×44 (mesma caixa do play).
            Abre a configuração de som em overlay — a barra não
            muda de tamanho nem se move. */}
        <button
          onClick={() => openSetup('device')}
          aria-label="Ajustar som"
          title="Ajustar som"
          data-testid="ajustar-som-mini"
          className="order-4 flex h-11 w-11 sm:order-none shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 text-white/70 transition-colors hover:border-rock-red hover:text-rock-red"
        >
          <SlidersHorizontal className="h-5 w-5" />
        </button>

        {/* Play/Pause/Reconectar: UM botão só, sempre 44×44.
            Offline troca o ícone e a ação, nunca o tamanho. */}
        <button
          onClick={isOffline ? retry : toggle}
          aria-label={isOffline ? 'Tentar reconectar' : isPlaying ? 'Pausar' : 'Ouvir'}
          className={`order-2 flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full text-white sm:order-none transition-colors ${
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

        {/* Sessão Videoclipe (pedido do Julio, 2026-12-22): entrada
            clara na barra, caixa fixa 44×44, seção em chunk lazy que
            só carrega ao abrir. A barra nunca muda de altura. */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('clipes:abrir'))}
          aria-label="Sessão Videoclipe — programação de clipes da rádio"
          title="Sessão Videoclipe"
          data-testid="clipes-mini"
          className="order-5 flex h-11 shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full border border-white/15 px-2 font-condensed text-[11px] font-semibold uppercase tracking-wide text-white/85 transition-colors hover:border-rock-gold hover:text-rock-gold sm:order-none sm:w-11 sm:px-0"
        >
          <Clapperboard className="h-[18px] w-[18px] shrink-0" />
          <span className="sm:hidden">Clipes</span>
        </button>

        {/* Roadmap / Nossa história (pedido do Julio, 2026-12-22):
            botão discreto no canto da barra, fora da primeira página.
            Só dispara o evento; a seção vive em chunk lazy e só
            carrega quando o ouvinte abre. Caixa fixa 44×44, a barra
            nunca muda de altura nem cobre conteúdo. */}
        <button
          onClick={() => window.dispatchEvent(new CustomEvent('roadmap:abrir'))}
          aria-label="Roadmap — nossa história, linha do tempo da rádio"
          title="Roadmap — nossa história"
          data-testid="roadmap-mini"
          className="order-6 flex h-11 shrink-0 items-center justify-center gap-1 overflow-hidden whitespace-nowrap rounded-full border border-white/15 px-2 font-condensed text-[11px] font-semibold uppercase tracking-wide text-white/85 transition-colors hover:border-rock-gold hover:text-rock-gold sm:order-none sm:w-11 sm:px-0"
        >
          <Milestone className="h-[18px] w-[18px] shrink-0" />
          <span className="sm:hidden">Roadmap</span>
        </button>
      </div>
    </div>
  );
}
