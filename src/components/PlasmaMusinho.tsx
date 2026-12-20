import { useEffect, useRef } from 'react';
import { usePlayer } from '@/context/PlayerContext';

/**
 * Esfera de plasma do DJ Musinho (ideia do Julio, 2026-12-19).
 *
 * Simulação visual comandada por dados REAIS do áudio que está
 * tocando (analisador WebAudio do player):
 *  - graves (40–180 Hz)   → campo central; passando do limiar, dispara
 *  - médios (400–1200 Hz) → alcance e difusão dos filamentos
 *  - agudos (7–12 kHz)    → número de filamentos e ramificações
 *  - cor                  → humor real do Musinho
 * Sem áudio, a esfera fica em repouso fraco (nunca finge som).
 * Cada disparo emite o evento `musinho:disparo` — é o diário de
 * laboratório com que o Musinho aprende física (ver musinho-lab).
 *
 * Saúde da aba: canvas de 64px (interno ≤96px), ~20fps, pausa com a
 * aba oculta, um canvas por vez, sem rede extra.
 */

export interface DisparoPlasma {
  graves: number; // 0–1
  medios: number;
  agudos: number;
  alcance: number; // 0–1
  ramos: number;
  ts: number;
}

// Parâmetros que o Musinho pode propor evoluir no laboratório
// (faixas seguras; promoção só com revisão + sim do Julio).
export const PLASMA_PARAMS = {
  limiarRuptura: 0.62, // campo (graves) que dispara a ruptura
  cooldownMs: 340, // teto de ~3 flashes/s (WCAG 2.3.1)
};

/**
 * Estado compartilhado entre os dois motores (Canvas e WebGL) e
 * entre instâncias (botão ↔ cabeçalho): trocar de motor não zera
 * o diário nem gera disparo espúrio na fronteira.
 */
export const plasmaCompartilhado = {
  suave: { low: 0, mid: 0, high: 0 },
  flash: 0,
  ultimoDisparo: 0,
  ultimoT: 0,
  faseAng: 0,
  faseJit: 0,
  faseFluxo: 0,
};

/** Suavização independente da taxa de quadros (dt em ms). */
export function suavizarBandas(
  alvo: { low: number; mid: number; high: number },
  dt: number,
) {
  const s = plasmaCompartilhado.suave;
  (['low', 'mid', 'high'] as const).forEach((k) => {
    const taxa = alvo[k] > s[k] ? 0.5 : 0.12;
    const fator = 1 - Math.pow(1 - taxa, dt / 50);
    s[k] += (alvo[k] - s[k]) * fator;
  });
  return s;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export default function PlasmaMusinho({
  cor,
  pensando = false,
  className = '',
}: {
  cor: string;
  pensando?: boolean;
  className?: string;
}) {
  const { status, getBandEnergy } = usePlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef(status);
  const corRef = useRef(cor);
  const pensandoRef = useRef(pensando);
  const desenharRef = useRef<((t: number) => void) | null>(null);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    corRef.current = cor;
  }, [cor]);
  useEffect(() => {
    pensandoRef.current = pensando;
  }, [pensando]);
  // Movimento reduzido: quadro parado, mas redesenha (sem animar)
  // quando cor/status mudam — nada de cor velha congelada.
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      desenharRef.current?.(performance.now());
    }
  }, [cor, status, pensando]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = 64;
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const reduzido = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const C = size / 2;
    const R = C - 1;
    let raf = 0;
    let ultimoDesenho = 0;

    const desenhar = (t: number) => {
      const comp = plasmaCompartilhado;
      const dt = comp.ultimoT ? Math.min(t - comp.ultimoT, 100) : 50;
      comp.ultimoT = t;
      const tocando = statusRef.current === 'playing';
      let alvo = { low: 0.05 + 0.03 * Math.sin(t * 0.0016), mid: 0.12, high: 0.05 };
      if (tocando) {
        const e = getBandEnergy();
        if (e) {
          alvo = {
            low: clamp01(e.low / 180),
            mid: clamp01(e.mid / 150),
            high: clamp01(e.high / 110),
          };
        }
      }
      // Ataque rápido, queda suave: o pulso acompanha a batida sem tremer.
      const { low, mid, high } = suavizarBandas(alvo, dt);

      if (tocando && low > PLASMA_PARAMS.limiarRuptura && t - comp.ultimoDisparo > PLASMA_PARAMS.cooldownMs) {
        comp.ultimoDisparo = t;
        comp.flash = 1;
        const detalhe: DisparoPlasma = {
          graves: low,
          medios: mid,
          agudos: high,
          alcance: 0.5 + 0.5 * mid,
          ramos: Math.round(high * 4),
          ts: Date.now(),
        };
        window.dispatchEvent(new CustomEvent('musinho:disparo', { detail: detalhe }));
      }
      comp.flash *= Math.pow(0.9, dt / 50);
      const flash = comp.flash;

      const corBruta = corRef.current;
      const corAtual = /^#?[0-9a-f]{6}$/i.test(corBruta.trim()) ? corBruta : '#38bdf8';
      const velocidade = pensandoRef.current ? 1.7 : 1;
      // Fases acumuladas (integral da velocidade): mudar médios ou
      // ligar o "pensando" acelera o giro sem saltar o padrão.
      comp.faseAng += dt * 0.00012 * velocidade * (1 + mid);
      comp.faseJit += dt * 0.004 * velocidade * (1 + mid * 1.6);
      ctx.clearRect(0, 0, size, size);

      const fundo = ctx.createRadialGradient(C, C, 2, C, C, R);
      fundo.addColorStop(0, '#141b45');
      fundo.addColorStop(0.6, '#0a0f2e');
      fundo.addColorStop(1, '#04060f');
      ctx.fillStyle = fundo;
      ctx.beginPath();
      ctx.arc(C, C, R, 0, Math.PI * 2);
      ctx.fill();

      // Filamentos e núcleo nunca escapam do vidro da esfera.
      ctx.save();
      ctx.beginPath();
      ctx.arc(C, C, R, 0, Math.PI * 2);
      ctx.clip();

      const nFil = 5 + Math.round(high * 5);
      const alcance = R * (0.5 + 0.5 * mid) * (1 + flash * 0.05);
      for (let i = 0; i < nFil; i += 1) {
        const ang = (i / nFil) * Math.PI * 2 + comp.faseAng;
        const pts: Array<[number, number]> = [];
        for (let s = 0; s <= 6; s += 1) {
          const rr = 4 + (alcance - 4) * (s / 6);
          const jit =
            Math.sin(comp.faseJit + i * 1.7 + s * 1.35) *
            (0.8 + s * 0.55) *
            (0.4 + mid);
          pts.push([
            C + Math.cos(ang) * rr + Math.cos(ang + Math.PI / 2) * jit,
            C + Math.sin(ang) * rr + Math.sin(ang + Math.PI / 2) * jit,
          ]);
        }
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let k = 1; k < pts.length; k += 1) ctx.lineTo(pts[k][0], pts[k][1]);
        ctx.strokeStyle = corAtual;
        ctx.globalAlpha = 0.16 + flash * 0.1;
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.globalAlpha = 0.5 + low * 0.45;
        ctx.lineWidth = 0.9;
        ctx.strokeStyle = '#eaf6ff';
        ctx.stroke();
        ctx.globalAlpha = 1;

        if (high > 0.45 && i % 2 === 0) {
          const bp = pts[4];
          ctx.beginPath();
          ctx.moveTo(bp[0], bp[1]);
          ctx.lineTo(bp[0] + Math.cos(ang + 0.7) * 8, bp[1] + Math.sin(ang + 0.7) * 8);
          ctx.strokeStyle = corAtual;
          ctx.globalAlpha = 0.5;
          ctx.lineWidth = 0.7;
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
      }

      const cr = 5 + low * 8 + flash * 3.5;
      const nucleo = ctx.createRadialGradient(C, C, 0, C, C, cr * 2.2);
      nucleo.addColorStop(0, 'rgba(255,255,255,0.95)');
      nucleo.addColorStop(0.35, corAtual);
      nucleo.addColorStop(1, 'rgba(80,90,255,0)');
      ctx.fillStyle = nucleo;
      ctx.beginPath();
      ctx.arc(C, C, cr * 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Vidro: aro + reflexo (a bolha translúcida que o Julio aprovou).
      ctx.strokeStyle = corAtual;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(C, C, R - 0.6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(C, C, R - 5, -2.4, -1.5);
      ctx.stroke();
    };

    desenharRef.current = desenhar;
    if (reduzido) {
      desenhar(performance.now());
      return () => {
        desenharRef.current = null;
      };
    }
    const tick = (t: number) => {
      raf = requestAnimationFrame(tick);
      // ~20fps por tempo (não por contagem): 90/120 Hz não dobra o custo.
      if (document.hidden || t - ultimoDesenho < 50) return;
      ultimoDesenho = t;
      desenhar(t);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      desenharRef.current = null;
    };
  }, [getBandEnergy]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      style={{ width: '100%', height: '100%' }}
      aria-hidden="true"
      title={
        status === 'playing'
          ? 'Esfera de plasma do Musinho'
          : 'Esfera de plasma do Musinho em repouso'
      }
      data-plasma-musinho="true"
    />
  );
}
