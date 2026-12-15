import { Play, ChevronDown } from 'lucide-react';
import { RADIO } from '@/data/site';
import { usePlayer } from '@/context/PlayerContext';
import Equalizer from './Equalizer';

interface HeroProps {
  onListenLive: () => void;
}

export default function Hero({ onListenLive }: HeroProps) {
  const { status, toggle } = usePlayer();
  const isPlaying = status === 'playing';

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
    <section id="inicio" className="relative flex min-h-screen items-start justify-center overflow-hidden pb-24 pt-36 sm:pt-40">
      {/* Background wave animation */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-30">
        {Array.from({ length: 9 }).map((_, i) => (
          <span
            key={i}
            className="mx-1 h-32 w-1.5 rounded-full bg-gradient-to-t from-rock-red/40 to-transparent animate-wave"
            style={{ animationDelay: `${i * 0.2}s`, animationDuration: `${3 + (i % 4) * 0.5}s` }}
          />
        ))}
      </div>

      {/* Graphite gradient + fine texture */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-rock-black via-rock-graphite/60 to-rock-black" />
      <div className="texture-noise pointer-events-none absolute inset-0 opacity-[0.05]" />

      {/* Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/3 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rock-red/25 blur-[130px]" />

      <div className="container-rock relative z-10 flex flex-col items-center text-center">
        <p className="section-eyebrow animate-fadeUp">São Paulo • Brasil</p>

        <h1 className="title-glow mt-4 font-display text-6xl leading-none tracking-wide text-white animate-fadeUp sm:text-7xl md:text-8xl lg:text-9xl">
          RÁDIO TATUAPÉ FM
        </h1>

        <p className="mt-4 font-condensed text-lg uppercase tracking-[0.3em] text-rock-gold animate-fadeUp sm:text-xl">
          Classic Rock • Hard Rock • Heavy Metal
        </p>

        <p className="mt-6 max-w-2xl text-base text-white/70 animate-fadeUp sm:text-lg">
          Dos anos 70 aos anos 90. Dos grandes clássicos às raridades. Das guitarras
          lendárias aos B-Sides que você quase nunca ouve.
        </p>

        <div className="mx-auto mt-10 flex w-full max-w-xs flex-col items-center gap-3 sm:max-w-sm">
          <button onClick={handlePrimary} className="btn-rock-primary w-full text-lg">
            <Play className="h-5 w-5" fill="currentColor" />
            {isPlaying ? 'Pausar' : 'Ouvir Ao Vivo'}
          </button>
          <button onClick={scrollToRequests} className="btn-rock-ghost w-full text-lg">
            Pedir Música
          </button>
          <button onClick={scrollToRadio} className="btn-rock-ghost w-full text-lg">
            Conheça a Rádio
          </button>
        </div>

        <div className="mt-12 flex items-center gap-3 text-white/50">
          <Equalizer active={isPlaying} bars={5} className="h-6" />
          <span className="font-condensed text-sm uppercase tracking-wider">
            {RADIO.slogan}
          </span>
          <Equalizer active={isPlaying} bars={5} className="h-6" />
        </div>
      </div>

      {/* Scroll hint */}
      <button
        onClick={scrollToRadio}
        className="absolute bottom-24 left-1/2 -translate-x-1/2 text-white/40 transition hover:text-rock-red sm:bottom-10"
        aria-label="Rolar para o player"
      >
        <ChevronDown className="h-6 w-6 animate-bounce" />
      </button>
    </section>
  );
}
