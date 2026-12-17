import { useLayoutEffect, useRef, useState } from 'react';

export interface FitTextResult {
  /** Texto já cortado para caber em 1 linha (com "…" só se precisou cortar). */
  text: string;
  /** true quando o nome completo não coube e foi truncado. */
  truncated: boolean;
  /** Largura real (px) do nome completo na fonte em uso. */
  fullWidth: number;
  /** Largura real (px) disponível na área do título. */
  availWidth: number;
  /** Quantos caracteres do nome original estão visíveis. */
  visibleChars: number;
}

let sharedCanvas: HTMLCanvasElement | null = null;

/**
 * Mede a largura real de um texto com a fonte exata do elemento
 * (família, peso, tamanho e espaçamento entre letras), usando canvas.
 * Nada de chute: é a mesma métrica que o navegador usa para desenhar.
 */
function measureTextWidth(text: string, font: string, letterSpacingPx: number): number {
  if (!sharedCanvas) sharedCanvas = document.createElement('canvas');
  const ctx = sharedCanvas.getContext('2d');
  if (!ctx) return text.length * 8;
  ctx.font = font;
  const base = ctx.measureText(text).width;
  // O canvas não soma o letter-spacing do CSS em todos os navegadores;
  // somamos manualmente: espaçamento entre cada par de letras.
  return base + letterSpacingPx * Math.max(0, text.length - 1);
}

/**
 * Calcula quantos caracteres do nome da música cabem na área do título,
 * medindo a largura real do contêiner e a largura real da fonte.
 *
 * Recalcula sozinho quando:
 *  - a área do título muda de tamanho (ResizeObserver: girar a tela,
 *    redimensionar a janela, abrir/fechar teclado, etc.);
 *  - a orientação muda (orientationchange);
 *  - a fonte termina de carregar (document.fonts), pois a métrica muda.
 *
 * A altura da barra não participa do cálculo: ela continua fixa.
 */
export function useFitText(fullText: string) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const probeRef = useRef<HTMLElement | null>(null);
  const [fit, setFit] = useState<FitTextResult>({
    text: fullText,
    truncated: false,
    fullWidth: 0,
    availWidth: 0,
    visibleChars: fullText.length,
  });

  useLayoutEffect(() => {
    const container = containerRef.current;
    const probe = probeRef.current;
    if (!container || !probe) return;

    let raf = 0;

    const compute = () => {
      const avail = container.clientWidth;
      if (avail <= 0) return;

      const cs = getComputedStyle(probe);
      const font = `${cs.fontStyle} ${cs.fontVariant} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const letterSpacing = parseFloat(cs.letterSpacing) || 0;

      const fullWidth = measureTextWidth(fullText, font, letterSpacing);
      if (fullWidth <= avail) {
        setFit({
          text: fullText,
          truncated: false,
          fullWidth,
          availWidth: avail,
          visibleChars: fullText.length,
        });
        return;
      }

      const ellipsisWidth = measureTextWidth('…', font, letterSpacing);

      // Busca binária: maior prefixo que ainda cabe com o "…" no fim.
      let lo = 0;
      let hi = fullText.length;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        const w = measureTextWidth(fullText.slice(0, mid), font, letterSpacing);
        if (w + ellipsisWidth <= avail) lo = mid;
        else hi = mid - 1;
      }

      const cut = fullText.slice(0, lo).replace(/\s+$/, '');
      setFit({
        text: `${cut}…`,
        truncated: true,
        fullWidth,
        availWidth: avail,
        visibleChars: cut.length,
      });
    };

    const schedule = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(compute);
    };

    compute();

    const ro = new ResizeObserver(schedule);
    ro.observe(container);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    document.fonts?.ready.then(schedule).catch(() => undefined);
    document.fonts?.addEventListener?.('loadingdone', schedule);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      document.fonts?.removeEventListener?.('loadingdone', schedule);
    };
  }, [fullText]);

  return { containerRef, probeRef, ...fit };
}
