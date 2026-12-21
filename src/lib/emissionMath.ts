/**
 * Painel de emissão — matemática pura (pedido do Julio, 2026-12-21).
 *
 * Mede eletricamente o que o site está ENVIANDO (espectro do stream
 * no AnalyserNode existente) e, durante a calibração, a diferença
 * emissão × recepção por banda = função de transferência do ambiente
 * (o que alto-falante + sala modificam no caminho).
 *
 * Limite honesto: consumo em watts NÃO é medido — o navegador não
 * tem sensor elétrico. O painel mostra nível de saída (RMS/pico em
 * dBFS, já incluindo o volume escolhido) como estimativa de nível,
 * nunca watts.
 *
 * Este módulo entra 100% via import dinâmico (painel de emissão e
 * calibração): peso zero no carregamento inicial. Funções puras,
 * testáveis sem DOM.
 */

// Frequências das bandas — manter em sincronia com EQ_BANDS em
// src/context/PlayerContext.tsx (120 / 500 / 2500 / 8000 Hz).
export const EMISSION_BAND_FREQS = [120, 500, 2500, 8000] as const;
export const EMISSION_BAND_LABELS = ['120 Hz', '500 Hz', '2,5 kHz', '8 kHz'] as const;

/**
 * Energia média por banda (dB) a partir dos bins de frequência de um
 * AnalyserNode (getFloatFrequencyData, valores em dB). Janela de
 * ±1/3 de oitava ao redor de cada banda — mesma conta da calibração,
 * para emissão e recepção serem comparáveis.
 */
export function bandEnergiesDbFromBins(
  bins: ArrayLike<number>,
  sampleRate: number,
  fftSize: number,
  freqs: readonly number[] = EMISSION_BAND_FREQS,
): number[] {
  const binHz = sampleRate / fftSize;
  return freqs.map((freq) => {
    const lo = Math.max(1, Math.floor(freq / 1.26 / binHz));
    const hi = Math.min(bins.length - 1, Math.ceil((freq * 1.26) / binHz));
    let sum = 0;
    let n = 0;
    for (let i = lo; i <= hi; i++) {
      const v = bins[i];
      if (Number.isFinite(v)) {
        sum += Math.pow(10, v / 10);
        n++;
      }
    }
    return n ? 10 * Math.log10(sum / n) : -100;
  });
}

/** RMS em dBFS a partir de amostras no domínio do tempo (-1..1). */
export function rmsDbFromSamples(samples: ArrayLike<number>): number {
  if (!samples.length) return -Infinity;
  let sum = 0;
  for (let i = 0; i < samples.length; i++) sum += samples[i] * samples[i];
  const rms = Math.sqrt(sum / samples.length);
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

/** Pico em dBFS a partir de amostras no domínio do tempo (-1..1). */
export function peakDbFromSamples(samples: ArrayLike<number>): number {
  let peak = 0;
  for (let i = 0; i < samples.length; i++) {
    const a = Math.abs(samples[i]);
    if (a > peak) peak = a;
  }
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

/**
 * Diferença emissão × recepção por banda (dB), normalizada pela
 * média: remove o nível geral (volume/distância do microfone, que
 * não é timbre) e deixa só a coloração do ambiente. Positivo = o
 * ambiente reforça esta banda; negativo = o ambiente "come" esta
 * banda. É a mesma diferença que a correção da Equalização Ativa
 * compensa (com sinal invertido, suavizada e limitada a ±6 dB).
 */
export function transferDiffDb(streamDb: number[], micDb: number[]): number[] {
  const diff = micDb.map((m, i) => m - (streamDb[i] ?? m));
  const mean = diff.reduce((a, b) => a + b, 0) / diff.length;
  return diff.map((d) => Math.round((d - mean) * 10) / 10);
}

/**
 * Forma espectral relativa (dB) para desenho: cada banda em relação
 * à média das bandas — permite comparar emissão e recepção lado a
 * lado mesmo com níveis absolutos diferentes.
 */
export function relativeShapeDb(bandsDb: number[]): number[] {
  const mean = bandsDb.reduce((a, b) => a + b, 0) / bandsDb.length;
  return bandsDb.map((v) => Math.round((v - mean) * 10) / 10);
}
