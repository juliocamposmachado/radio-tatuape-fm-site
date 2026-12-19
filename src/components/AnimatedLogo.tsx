import { useEffect, useRef } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import { NatalGorroLogo } from './NatalDecor';

/**
 * Logo animado da rádio no fundo do hero: o disco do logo original com
 * um anel neon girando nas cores dele e um brilho que pulsa no ritmo
 * da música que está tocando (energia dos graves do analisador).
 * É só visual: não toca no áudio nem no clipe de fundo. Quando a
 * rádio está pausada (ou o analisador ainda não ligou), o logo
 * "respira" devagar.
 */
export default function AnimatedLogo() {
  const { status, getBandEnergy } = usePlayer();
  const discRef = useRef<HTMLDivElement | null>(null);
  const glowRef = useRef<HTMLDivElement | null>(null);
  const statusRef = useRef(status);
  statusRef.current = status;

  useEffect(() => {
    let raf = 0;
    let smooth = 0;
    let frame = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      // ~15fps, nada com a aba oculta e nada quando o clipe cobre o
      // logo (animar o invisivel so gasta CPU — desempenho primeiro,
      // Julio 2026-12-19).
      if (document.hidden || ++frame % 4 !== 0) return;
      if (document.querySelector('[data-hero-video-playing="true"]')) return;
      const disc = discRef.current;
      const glow = glowRef.current;
      if (!disc || !glow) return;
      const t = performance.now() / 1000;
      let level = 0;
      if (statusRef.current === 'playing') {
        const energy = getBandEnergy();
        if (energy) level = Math.min(1, energy.low / 190);
      }
      // Suaviza para o pulso acompanhar a batida sem tremer.
      smooth += (level - smooth) * 0.35;
      const breathe = 0.012 * Math.sin(t * 0.9);
      const scale = 1 + breathe + smooth * 0.055;
      disc.style.transform = `scale(${scale.toFixed(4)})`;
      glow.style.opacity = (0.35 + smooth * 0.55).toFixed(3);
      glow.style.transform = `scale(${(1 + smooth * 0.12).toFixed(4)})`;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getBandEnergy]);

  return (
    // z-0: fica ATRÁS do clipe (z-[1]). Quando o clipe toca, ele cobre
    // o logo; entre as músicas (sem clipe), o logo animado aparece.
    <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center" aria-hidden="true">
      <div className="relative" style={{ width: 'min(39vmin, 320px)', height: 'min(39vmin, 320px)' }}>
        {/* Brilho quente atrás do disco, pulsa com os graves */}
        <div
          ref={glowRef}
          className="absolute inset-[-12%] rounded-full"
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,30,0.55) 0%, rgba(255,40,60,0.28) 45%, transparent 70%)',
            filter: 'blur(30px)',
            opacity: 0.35,
          }}
        />
        {/* Anel neon girando nas cores do logo */}
        <div
          className="animated-logo-ring absolute inset-[-3.5%] rounded-full"
          style={{
            background:
              'conic-gradient(from 0deg, #ff3b30, #ff8a1e, #ffc21e, #ff3d7e, #7a5cff, #3d9bff, #ff3b30)',
            WebkitMask:
              'radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))',
            mask: 'radial-gradient(farthest-side, transparent calc(100% - 7px), #000 calc(100% - 6px))',
            opacity: 0.85,
          }}
        />
        {/* Gorro de Natal no canto do disco (sazonal — NatalDecor.tsx).
            Fica dentro do container z-0: quando o clipe cobre o logo,
            o gorro some junto, nunca sobre o clipe. */}
        <NatalGorroLogo />
        {/* Disco do logo original */}
        <div ref={discRef} className="absolute inset-0 will-change-transform">
          <img
            src="/radio-tatuape-fm-site/logo-original-disco.png"
            alt=""
            className="h-full w-full rounded-full object-cover opacity-90"
            draggable={false}
          />
        </div>
      </div>
    </div>
  );
}
