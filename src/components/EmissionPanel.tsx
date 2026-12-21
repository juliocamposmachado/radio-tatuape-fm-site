import { useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import {
  EMISSION_BAND_LABELS,
  bandEnergiesDbFromBins,
  peakDbFromSamples,
  relativeShapeDb,
  rmsDbFromSamples,
  transferDiffDb,
} from '@/lib/emissionMath';

/**
 * Painel de emissão (pedido do Julio, 2026-12-21) — import dinâmico,
 * fora do carregamento inicial; o chunk só carrega quando o ouvinte
 * abre o painel pela primeira vez.
 *
 * Mostra eletricamente o que o site está ENVIANDO: espectro ao vivo
 * por banda (AnalyserNode existente do player — nenhum grafo novo),
 * RMS e pico em dBFS. Durante a calibração da Equalização Ativa,
 * mostra emissão × recepção por banda e a diferença (função de
 * transferência do ambiente), reaproveitando a mesma captura de
 * microfone da medição — sem segunda captura.
 *
 * Limite honesto: consumo em watts NÃO é medido (o navegador não
 * tem sensor elétrico). O "nível de saída" é RMS/pico em dBFS, já
 * incluindo o volume escolhido — estimativa de nível, nunca watts.
 *
 * Leveza (regra do Julio: não pesar a aba): o desenho roda em
 * requestAnimationFrame SOMENTE com o painel aberto e a aba visível;
 * fechou ou ocultou a aba → cancela tudo. Zero polling fora disso.
 */

const DB_MIN = -95;
const DB_MAX = -25;

interface Readout {
  rmsDb: number;
  peakDb: number;
  measuring: boolean;
  diffDb: number[] | null;
}

function fmtDb(v: number): string {
  return Number.isFinite(v) ? `${v.toFixed(1)} dBFS` : '—';
}

export default function EmissionPanel() {
  const {
    emissionOpen,
    closeEmission,
    getEmissionAnalyser,
    ensureEq,
    eqStatus,
    roomLiveRef,
    volume,
    muted,
    status,
  } = usePlayer();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [readout, setReadout] = useState<Readout>({
    rmsDb: -Infinity,
    peakDb: -Infinity,
    measuring: false,
    diffDb: null,
  });
  const [analyserReady, setAnalyserReady] = useState(false);

  // Desenho ao vivo: só com painel aberto + aba visível.
  useEffect(() => {
    if (!emissionOpen) return;
    let raf = 0;
    let running = false;
    let frame = 0;
    let lastDomUpdate = 0;
    // Suavização de exibição (EMA) das bandas de emissão.
    let ema: number[] | null = null;
    let emaMic: number[] | null = null;

    const draw = () => {
      if (!running) return;
      raf = requestAnimationFrame(draw);
      frame++;
      if (frame % 2) return; // ~30 fps: suficiente e leve
      const canvas = canvasRef.current;
      const analyser = getEmissionAnalyser();
      if (!canvas || !analyser) return;
      const ctx2d = canvas.getContext('2d');
      if (!ctx2d) return;

      const bins = new Float32Array(analyser.frequencyBinCount);
      analyser.getFloatFrequencyData(bins);
      const bands = bandEnergiesDbFromBins(
        bins,
        analyser.context.sampleRate,
        analyser.fftSize,
      );
      ema = ema ? ema.map((v, i) => 0.65 * v + 0.35 * bands[i]) : bands;

      const live = roomLiveRef.current;
      const measuring = !!live;
      let diffDb: number[] | null = null;
      if (live) {
        emaMic = emaMic
          ? emaMic.map((v, i) => 0.65 * v + 0.35 * live.micDb[i])
          : [...live.micDb];
        diffDb = transferDiffDb(live.streamDb, live.micDb);
      } else {
        emaMic = null;
      }

      // --- desenho ---
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx2d.clearRect(0, 0, w, h);
      const padB = 18;
      const chartH = h - padB - 6;
      const groupW = w / ema.length;
      const scale = (db: number) =>
        Math.max(0, Math.min(1, (db - DB_MIN) / (DB_MAX - DB_MIN))) * chartH;
      // grade horizontal a cada 20 dB
      ctx2d.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx2d.fillStyle = 'rgba(255,255,255,0.45)';
      ctx2d.font = '9px system-ui, sans-serif';
      for (let db = -80; db <= -40; db += 20) {
        const y = 6 + chartH - scale(db);
        ctx2d.beginPath();
        ctx2d.moveTo(0, y);
        ctx2d.lineTo(w, y);
        ctx2d.stroke();
        ctx2d.fillText(`${db}`, 2, y - 2);
      }
      const shapeE = measuring ? relativeShapeDb(ema) : null;
      const shapeM = measuring && emaMic ? relativeShapeDb(emaMic) : null;
      ema.forEach((db, i) => {
        const cx = groupW * i + groupW / 2;
        if (measuring && shapeE && shapeM) {
          // Emissão × recepção: forma relativa (±12 dB em torno do meio)
          const midY = 6 + chartH / 2;
          const px = (rel: number) => (Math.max(-12, Math.min(12, rel)) / 12) * (chartH / 2);
          const bw = Math.min(22, groupW / 4);
          ctx2d.fillStyle = '#fbbf24';
          const he = px(shapeE[i]);
          ctx2d.fillRect(cx - bw - 2, midY - Math.max(he, 1), bw, Math.max(Math.abs(he), 2));
          ctx2d.fillStyle = '#38bdf8';
          const hm = px(shapeM[i]);
          ctx2d.fillRect(cx + 2, midY - Math.max(hm, 1), bw, Math.max(Math.abs(hm), 2));
          ctx2d.strokeStyle = 'rgba(255,255,255,0.25)';
          ctx2d.beginPath();
          ctx2d.moveTo(groupW * i + 4, midY);
          ctx2d.lineTo(groupW * (i + 1) - 4, midY);
          ctx2d.stroke();
        } else {
          const bw = Math.min(40, groupW / 2);
          const bh = Math.max(2, scale(db));
          ctx2d.fillStyle = '#fbbf24';
          ctx2d.fillRect(cx - bw / 2, 6 + chartH - bh, bw, bh);
        }
        ctx2d.fillStyle = 'rgba(255,255,255,0.65)';
        ctx2d.font = '10px system-ui, sans-serif';
        ctx2d.textAlign = 'center';
        ctx2d.fillText(EMISSION_BAND_LABELS[i], cx, h - 5);
        ctx2d.textAlign = 'left';
      });

      // Números no DOM: no máximo 4×/s (não pesar a aba).
      const now = performance.now();
      if (now - lastDomUpdate >= 250) {
        lastDomUpdate = now;
        const samples = new Float32Array(analyser.fftSize);
        analyser.getFloatTimeDomainData(samples);
        setReadout({
          rmsDb: rmsDbFromSamples(samples),
          peakDb: peakDbFromSamples(samples),
          measuring,
          diffDb,
        });
        setAnalyserReady(true);
      }
    };

    const start = () => {
      if (running || document.visibilityState !== 'visible') return;
      running = true;
      raf = requestAnimationFrame(draw);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };
    document.addEventListener('visibilitychange', onVisibility);
    start();
    return () => {
      stop();
      document.removeEventListener('visibilitychange', onVisibility);
    };
    // getEmissionAnalyser/roomLiveRef são estáveis (refs).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [emissionOpen]);

  if (!emissionOpen) return null;

  const hasAnalyser = analyserReady || !!getEmissionAnalyser();

  return (
    <div className="fixed bottom-24 left-1/2 z-[71] w-[min(94vw,400px)] -translate-x-1/2 rounded-2xl border border-white/15 bg-black/90 p-4 text-white shadow-2xl backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-semibold">Painel de emissão</p>
        <button
          type="button"
          onClick={closeEmission}
          aria-label="Fechar painel de emissão"
          className="rounded-lg border border-white/25 px-2 py-0.5 text-xs text-white/80"
        >
          Fechar
        </button>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-white/70">
        O que o site está enviando agora, medido eletricamente no próprio
        sinal — por banda, sem gravar nada.
      </p>

      {hasAnalyser ? (
        <>
          <canvas ref={canvasRef} className="mt-2 h-36 w-full" />
          {readout.measuring ? (
            <p className="text-[11px] leading-relaxed text-white/70">
              <span className="text-amber-300">■ emissão</span>{' '}
              <span className="text-sky-300">■ recepção (microfone)</span> —
              forma relativa por banda. Diferença do ambiente:{' '}
              {readout.diffDb
                ? readout.diffDb
                    .map(
                      (v, i) =>
                        `${EMISSION_BAND_LABELS[i]} ${v > 0 ? '+' : ''}${v} dB`,
                    )
                    .join(' · ')
                : 'medindo…'}
              . Positivo = o ambiente reforça; negativo = o ambiente
              &ldquo;come&rdquo; esta banda. É essa diferença que a
              calibração compensa.
            </p>
          ) : (
            <p className="text-[11px] text-white/60">
              Nível por banda do sinal enviado (dBFS). Durante a calibração
              do ambiente, este painel mostra emissão × recepção ao vivo.
            </p>
          )}
          <div className="mt-2 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white/5 px-2 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-white/50">Nível (RMS)</p>
              <p className="text-sm font-bold">{fmtDb(readout.rmsDb)}</p>
            </div>
            <div className="rounded-xl bg-white/5 px-2 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-white/50">Pico</p>
              <p className="text-sm font-bold">{fmtDb(readout.peakDb)}</p>
            </div>
            <div className="rounded-xl bg-white/5 px-2 py-1.5">
              <p className="text-[10px] uppercase tracking-wide text-white/50">Volume</p>
              <p className="text-sm font-bold">
                {muted ? 'mudo' : `${Math.round(volume * 100)}%`}
              </p>
            </div>
          </div>
          {status !== 'playing' && (
            <p className="mt-2 text-[11px] text-amber-300/90">
              A rádio não está tocando agora — aperte o play para ver a
              emissão ao vivo.
            </p>
          )}
        </>
      ) : (
        <div className="mt-3">
          <p className="text-xs leading-relaxed text-white/70">
            A medição usa a cadeia de equalização do player, que ainda não
            foi ligada nesta sessão.
            {eqStatus === 'unavailable'
              ? ' Neste navegador/servidor ela está indisponível (o áudio toca direto, sem passar pelo medidor).'
              : ''}
          </p>
          {eqStatus !== 'unavailable' && (
            <button
              type="button"
              onClick={() => void ensureEq().then(() => setAnalyserReady(!!getEmissionAnalyser()))}
              className="mt-2 w-full rounded-xl bg-amber-400 px-3 py-2 text-sm font-bold text-black"
            >
              Ligar medição de emissão
            </button>
          )}
        </div>
      )}

      <p className="mt-3 border-t border-white/10 pt-2 text-[11px] leading-relaxed text-white/55">
        Nível de saída é estimativa em dBFS (já inclui o volume escolhido).
        Consumo em watts não é medido: o navegador não tem sensor elétrico —
        quem prometer watts aqui estaria chutando.
      </p>
    </div>
  );
}
