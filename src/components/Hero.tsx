import { useState } from 'react';
import { Check, Play, Smartphone, X } from 'lucide-react';
import { RADIO } from '@/data/site';
import { usePlayer } from '@/context/PlayerContext';
import { useRadioStatus } from '@/hooks/useRadioStatus';
import { identifyTrack } from '@/utils/songTitle';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import Equalizer from './Equalizer';
import HeroVideoBackground from './HeroVideoBackground';
import AnimatedLogo from './AnimatedLogo';
import React, { Suspense } from 'react';
// Decoração de Natal sob demanda (calibração 18:37): chunk separado,
// carrega depois do áudio/clipe.
const NatalLuzinhas = React.lazy(() =>
  import('./NatalDecor').then((m) => ({ default: m.NatalLuzinhas })),
);
const NatalNeve = React.lazy(() =>
  import('./NatalDecor').then((m) => ({ default: m.NatalNeve })),
);
const NatalSelinho = React.lazy(() =>
  import('./NatalDecor').then((m) => ({ default: m.NatalSelinho })),
);

interface HeroProps {
  onListenLive: () => void;
  recolhido: boolean;
}

export default function Hero({ onListenLive, recolhido }: HeroProps) {
  const { status, toggle } = usePlayer();
  const { metadata, albumArt } = useRadioStatus();
  const faixa = identifyTrack(metadata.currentSong);
  const isPlaying = status === 'playing';
  const { canInstall, installed, promptInstall } = useInstallPrompt();
  const [showInstallHelp, setShowInstallHelp] = useState(false);

  function handleInstallApp() {
    if (canInstall) {
      void promptInstall();
    } else {
      setShowInstallHelp((v) => !v);
    }
  }

  function handlePrimary() {
    if (status === 'playing') {
      toggle();
    } else {
      onListenLive();
    }
  }

  function scrollToRadio() {
    document.querySelector('#radio')?.scrollIntoView({ behavior: 'smooth' });
  }

  function scrollToRequests() {
    document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <section id="inicio" className={`hero-section relative flex min-h-svh items-center justify-center overflow-hidden bg-[#0a0a0a] pb-36 pt-24 sm:pt-28 ${recolhido ? 'hero-recolhido' : ''}`}>
      {/* Conteudo centrado opticamente na area do video (Julio,
          2026-12-19 18:27): respiro em cima e embaixo, bloco no
          centro — nada colado no topo. O pb maior que o pt deixa o
          centro optico um pouco acima do centro geometrico. */}
      {/* Fundo: logo animado pulsando no ritmo da música da rádio.
          Entre as músicas ele segue vivo (respira devagar), sem
          interferir no áudio nem no clipe de fundo. */}
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,#160606_0%,#0a0a0a_70%)]" />
      {/* Celular: fundo de chamas em loop (Julio 2026-12-19) — o logo
          some no mobile, o fogo assume o fundo. Desktop: logo animado. */}
      <video
        className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-45 lg:hidden"
        src={`${import.meta.env.BASE_URL}videos/chamas-loop.mp4`}
        poster={`${import.meta.env.BASE_URL}videos/chamas-poster.jpg`}
        autoPlay
        muted
        loop
        playsInline
        preload="auto"
        aria-hidden="true"
      />
      {/* Malha quadriculada sobre as chamas: mesma tecnica do desktop
          (disfarca a compressao). Suavizada as 18:20 a pedido do Julio:
          pontos 0,46->0,20, grade 3px->5px, scanlines 0,16->0,05. */}
      <div
        className="pointer-events-none absolute inset-0 lg:hidden"
        style={{
          backgroundImage:
            'radial-gradient(rgba(0,0,0,0.10) 1px, transparent 1.4px), repeating-linear-gradient(0deg, rgba(0,0,0,0.02) 0 1px, transparent 1px 6px)',
          backgroundSize: '6px 6px, 100% 6px',
        }}
        aria-hidden="true"
      />
      <div className="hidden lg:block">
        <AnimatedLogo />
      </div>

      {/* Vídeo mudo da música ao vivo, atrás de todo o conteúdo do hero */}
      <HeroVideoBackground recolhido={recolhido} />

      {/* Brilho suave varrendo o fundo de tempos em tempos */}
      <div className="hero-shine pointer-events-none z-[2]" />

      {/* (Removido em 2026-12-19 18:21 a pedido do Julio: a animacao de
          barrinhas vermelhas no centro aparecia sobre o clipe como
          "tracos vermelhos". Indicador de tocando ja existe na barra
          fixa do player; sobre o video, nada.) */}

      {/* Véu escuro sobre o vídeo: mantém título, texto e botões legíveis.
          Com o texto recolhido, o véu clareia para o fundo/clipe aparecer. */}
      <div className="hero-veil pointer-events-none absolute inset-0 z-[2] bg-gradient-to-b from-rock-black/70 via-rock-black/25 to-rock-black/85" />
      <div className="hero-veil pointer-events-none absolute inset-0 z-[2] bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.38),transparent_68%)]" />
      <div className="texture-noise pointer-events-none absolute inset-0 z-[2] opacity-[0.05]" />

      {/* Glow */}
      <div className="hero-veil pointer-events-none absolute left-1/2 top-1/3 z-[2] h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rock-red/25 blur-[130px]" />

      {/* Decoração de Natal (sazonal, aditiva — ver NatalDecor.tsx):
          luzinhas LED no topo e neve leve, acima do véu e abaixo do
          conteúdo, sem cobrir player nem texto. */}
      <Suspense fallback={null}><NatalLuzinhas /></Suspense>
      <Suspense fallback={null}><NatalNeve /></Suspense>

      {/* Recolher/mostrar o texto do hero: botão do olhinho no menu lateral
          (SideRail). A barra fixa do player nunca some. */}
      <div className="hero-content container-rock relative z-10 flex flex-col items-center text-center">
        <p className="section-eyebrow animate-fadeUp">São Paulo • Brasil</p>

        <h1 className="hero-title title-glow mt-4 font-display text-6xl leading-none tracking-wide text-white animate-fadeUp sm:text-7xl md:text-8xl lg:text-9xl">
          RÁDIO TATUAPÉ <span className="whitespace-nowrap">FM</span>
        </h1>

        <p className="hero-subtitle mt-4 font-condensed text-lg uppercase tracking-[0.3em] text-rock-gold animate-fadeUp sm:text-xl">
          Classic Rock • Hard Rock • Heavy Metal
        </p>

        <Suspense fallback={null}><NatalSelinho /></Suspense>
        {/* Crédito do criador na vitrine (Julio, 2027-01-01): legível,
            sem ficar minúsculo/apagado no celular. */}
        <p className="hero-credito mt-3 font-condensed text-base uppercase tracking-[0.18em] text-white/85 [text-shadow:0_1px_10px_rgba(0,0,0,0.8)] animate-fadeUp">
          Criada por <span className="font-bold text-rock-gold">Julio Cesar Campos Machado</span>
        </p>

        <p className="hero-desc mt-6 max-w-2xl text-base text-white/85 [text-shadow:0_1px_12px_rgba(0,0,0,0.65)] animate-fadeUp sm:text-lg">
          Dos anos 70 aos anos 90. Dos grandes clássicos às raridades. Das guitarras
          lendárias aos B-Sides que você quase nunca ouve.
        </p>

        {/* Card da faixa tocando (jogo dos erros, Julio 2026-12-22):
            capa nítida em lugar próprio, legível, sem texto por cima —
            acompanha a música pelo estado compartilhado. */}
        {albumArt && (faixa.artist || faixa.title) && (
          <div className="mt-6 flex max-w-[92vw] items-center gap-3 rounded-2xl border border-white/15 bg-black/60 py-2 pl-2 pr-4 text-left shadow-2xl backdrop-blur-md animate-fadeUp">
            <img
              src={albumArt}
              alt={`Capa de ${faixa.title || 'faixa tocando'}`}
              className="h-16 w-16 shrink-0 rounded-xl object-cover sm:h-20 sm:w-20"
              loading="lazy"
            />
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-[0.2em] text-rock-gold">
                Tocando agora
              </span>
              <span className="block truncate font-condensed text-lg font-bold leading-tight text-white">
                {faixa.title || metadata.currentSong}
              </span>
              {faixa.artist && (
                <span className="block truncate text-sm leading-tight text-white/75">
                  {faixa.artist}
                </span>
              )}
            </span>
          </div>
        )}

        <div className="hero-buttons mx-auto mt-6 flex w-full max-w-xs flex-col items-center gap-3 sm:max-w-sm">
          <button onClick={handlePrimary} className="btn-rock-primary w-full text-lg">
            <Play className="h-5 w-5" fill="currentColor" />
            {isPlaying ? 'Pausar' : 'Ouvir Ao Vivo'}
          </button>
          {/* Desktop ainda não tem oferta de app (decisão do Julio,
              2026-12-18): no computador, só o site. No celular, o botão
              instala o site como app (PWA). */}
          <span className="relative block w-full lg:hidden">
            {installed ? (
              <span className="btn-rock-ghost w-full border-green-500/60 bg-green-700/80 text-lg font-bold text-white backdrop-blur-sm">
                <Check className="h-5 w-5" /> App instalado
              </span>
            ) : (
              <button
                type="button"
                onClick={handleInstallApp}
                aria-expanded={showInstallHelp}
                className="btn-rock-ghost w-full bg-yellow-400/90 text-lg font-bold text-black backdrop-blur-sm transition hover:bg-yellow-300"
              >
                <Smartphone className="h-5 w-5" /> Instalar o app
              </button>
            )}
            {showInstallHelp && !installed && (
              <span className="absolute left-1/2 top-full z-50 mt-2 block w-72 max-w-[85vw] -translate-x-1/2 rounded-2xl border border-white/15 bg-neutral-900 p-4 text-left text-sm leading-relaxed text-neutral-100 shadow-2xl">
                <button
                  type="button"
                  onClick={() => setShowInstallHelp(false)}
                  aria-label="Fechar instruções de instalação"
                  className="absolute right-2 top-2 rounded-full p-1 text-neutral-400 transition hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
                <strong className="block pr-6">Instalar a Rádio Tatuapé FM</strong>
                <span className="mt-2 block">
                  No <strong>Chrome</strong>: toque no menu <strong>⋮</strong> e escolha{' '}
                  <strong>“Instalar app”</strong> ou <strong>“Adicionar à tela inicial”</strong>.
                </span>
                <span className="mt-2 block">
                  No <strong>iPhone</strong>: toque em <strong>Compartilhar</strong> e depois em{' '}
                  <strong>“Adicionar à Tela de Início”</strong>.
                </span>
                <span className="mt-2 block text-neutral-400">
                  Depois de instalar, a rádio abre como aplicativo, com ícone próprio.
                </span>
              </span>
            )}
          </span>
          <button onClick={scrollToRequests} className="btn-rock-ghost w-full bg-rock-black/35 text-lg backdrop-blur-sm">
            Pedir Música
          </button>
          <button onClick={scrollToRadio} className="btn-rock-ghost w-full bg-rock-black/35 text-lg backdrop-blur-sm">
            Conheça a Rádio
          </button>
        </div>

        <div className="hero-slogan mt-8 flex items-center gap-3 text-white/50">
          <Equalizer active={isPlaying} bars={5} className="h-6" />
          <span className="font-condensed text-sm uppercase tracking-wider">
            {RADIO.slogan}
          </span>
          <Equalizer active={isPlaying} bars={5} className="h-6" />
        </div>

      </div>

    </section>
  );
}
