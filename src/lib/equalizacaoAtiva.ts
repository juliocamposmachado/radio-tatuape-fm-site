import { bandasLog, correcaoEq } from '@/lib/peakGuard';
import { anotarCalibracao, calibracaoExistente } from '@/lib/bloquinhoMusinho';

/**
 * Equalização Ativa autônoma (Julio, 2026-12-20).
 *
 * O DJ Musinho ouve o ambiente do ouvinte e replica o som
 * equalizado nos estúdios da Rádio Tatuapé FM na casa dele:
 *  - roda sozinha na entrada (primeiro play da sessão), sem botão;
 *  - só com o consentimento salvo no localStorage deste aparelho
 *    (tatuape-mapa-acustico-v1, consent = 'sim');
 *  - usa a própria música da rádio como sinal de teste: compara o
 *    espectro que sai do stream com o espectro que o microfone
 *    ouve na sala — a diferença é a resposta do ambiente;
 *  - corrige para a curva de referência do estúdio (correcaoEq),
 *    aplica no EQ pessoal e salva no localStorage;
 *  - microfone liga por ~8 segundos e desliga; nenhum áudio sai
 *    do aparelho, só números de bandas são calculados;
 *  - recalibra no máximo 1× por semana (ou quando não há
 *    calibração salva). Tetos de proteção continuam valendo.
 */

const MAPA_KEY = 'tatuape-mapa-acustico-v1';
const ATIVA_KEY = 'tatuape-eq-ativa-v1';
const SEMANA_MS = 7 * 24 * 60 * 60 * 1000;
const N_BANDAS = 24;

function consentiu(): boolean {
  try {
    const raw = window.localStorage.getItem(MAPA_KEY);
    if (!raw) return false;
    return (JSON.parse(raw) as { consent?: unknown }).consent === 'sim';
  } catch {
    return false;
  }
}

function calibracaoVencida(): boolean {
  // O bloquinho manda: sempre busca se já existe calibração do ouvinte.
  const existente = calibracaoExistente();
  if (existente) return Date.now() - existente.ts > SEMANA_MS;
  try {
    const raw = window.localStorage.getItem(ATIVA_KEY);
    if (!raw) return true;
    const ts = (JSON.parse(raw) as { ts?: unknown }).ts;
    return typeof ts !== 'number' || Date.now() - ts > SEMANA_MS;
  } catch {
    return true;
  }
}

function mediana(v: number[]): number {
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] ?? 0;
}

export async function calibrarAmbienteAutonomo(opts: {
  espectroStream: () => number[] | null;
  aplicar: (ganhosDb: number[]) => void;
  volumeAudivel: () => boolean;
}): Promise<'aplicada' | 'sem-consentimento' | 'em-dia' | 'sem-mic' | 'sem-sinal'> {
  if (!consentiu()) return 'sem-consentimento';
  if (!calibracaoVencida()) return 'em-dia';
  if (!navigator.mediaDevices?.getUserMedia) return 'sem-mic';
  if (!opts.volumeAudivel()) return 'sem-sinal';

  let stream: MediaStream | null = null;
  let ctx: AudioContext | null = null;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return 'sem-mic';
    ctx = new AC();
    await ctx.resume().catch(() => undefined);
    if (ctx.state !== 'running') return 'sem-mic';
    const mic = ctx.createMediaStreamSource(stream);
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.4;
    analyser.minDecibels = -120;
    analyser.maxDecibels = 0;
    mic.connect(analyser);

    const micAmostras: number[][] = Array.from({ length: N_BANDAS }, () => []);
    const streamAmostras: number[][] = Array.from({ length: N_BANDAS }, () => []);
    const data = new Float32Array(analyser.frequencyBinCount);
    const fim = Date.now() + 8000;
    while (Date.now() < fim) {
      analyser.getFloatFrequencyData(data);
      const micBandas = bandasLog(data, ctx.sampleRate, analyser.fftSize, N_BANDAS);
      const streamBandas = opts.espectroStream();
      if (streamBandas && streamBandas.length === N_BANDAS) {
        for (let i = 0; i < N_BANDAS; i += 1) {
          micAmostras[i].push(micBandas[i]);
          streamAmostras[i].push(streamBandas[i]);
        }
      }
      await new Promise((r) => setTimeout(r, 250));
    }
    if (micAmostras[0].length < 8) return 'sem-sinal';

    // Resposta do ambiente = o que a sala fez com o som do stream.
    const resposta = micAmostras.map((v, i) => mediana(v) - mediana(streamAmostras[i]));
    const ganhos = correcaoEq(resposta);
    opts.aplicar(ganhos);
    anotarCalibracao(ganhos, 'autonoma');
    try {
      window.localStorage.setItem(ATIVA_KEY, JSON.stringify({ ts: Date.now(), ganhos }));
    } catch {
      /* vale só nesta sessão */
    }
    return 'aplicada';
  } catch {
    return 'sem-mic';
  } finally {
    stream?.getTracks().forEach((t) => t.stop());
    if (ctx) void ctx.close().catch(() => undefined);
  }
}
