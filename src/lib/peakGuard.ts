/**
 * Mapa de evolução acústica — lógica pura (ideia do Julio, 2026-12-19).
 *
 * Três trabalhos, todos com dados reais e limites honestos:
 *  1. Medir picos/clipping do sinal (proteção de ouvido e falante).
 *  2. Detectar anomalias na resposta medida do falante do ouvinte
 *     (banda ausente, tweeter fraco, excesso) — sintoma com nível
 *     de confiança, nunca diagnóstico de certeza.
 *  3. Calcular a correção de EQ pessoal (limitada a ±6 dB) e cortes
 *     de proteção, sem forçar um falante que já está sofrendo.
 *
 * Sem DOM/WebAudio aqui: funções puras, testáveis fora do navegador.
 */

export interface MedidaPicos {
  picoDb: number; // dBFS do maior pico (0 = teto digital)
  rmsDb: number;
  amostrasClipadas: number; // amostras em |x| >= 0.999
  totalAmostras: number;
}

export function medirPicos(data: Float32Array): MedidaPicos {
  let pico = 0;
  let somaQuad = 0;
  let clipadas = 0;
  for (let i = 0; i < data.length; i += 1) {
    const a = Math.abs(data[i]);
    if (a > pico) pico = a;
    somaQuad += data[i] * data[i];
    if (a >= 0.999) clipadas += 1;
  }
  const rms = data.length ? Math.sqrt(somaQuad / data.length) : 0;
  const paraDb = (v: number) => (v <= 0 ? -100 : 20 * Math.log10(v));
  return {
    picoDb: paraDb(pico),
    rmsDb: paraDb(rms),
    amostrasClipadas: clipadas,
    totalAmostras: data.length,
  };
}

/**
 * Agrupa o espectro (dB por bin do AnalyserNode) em bandas logarítmicas
 * entre 40 Hz e 16 kHz. Retorna o nível médio em dB de cada banda.
 */
export function bandasLog(
  freqDb: Float32Array,
  sampleRate: number,
  fftSize: number,
  nBandas = 24,
): number[] {
  const binHz = sampleRate / fftSize;
  const fMin = 40;
  const fMax = 16000;
  const bandas: number[] = [];
  for (let b = 0; b < nBandas; b += 1) {
    const f0 = fMin * Math.pow(fMax / fMin, b / nBandas);
    const f1 = fMin * Math.pow(fMax / fMin, (b + 1) / nBandas);
    const i0 = Math.max(0, Math.floor(f0 / binHz));
    const i1 = Math.min(freqDb.length - 1, Math.ceil(f1 / binHz));
    let soma = 0;
    let n = 0;
    for (let i = i0; i <= i1; i += 1) {
      if (Number.isFinite(freqDb[i])) {
        soma += freqDb[i];
        n += 1;
      }
    }
    bandas.push(n ? soma / n : -100);
  }
  return bandas;
}

export function freqDaBanda(banda: number, nBandas = 24): number {
  return 40 * Math.pow(16000 / 40, (banda + 0.5) / nBandas);
}

export type TipoAnomalia =
  | 'banda-fraca'
  | 'banda-excesso'
  | 'tweeter-fraco'
  | 'woofer-fraco';

export interface Anomalia {
  tipo: TipoAnomalia;
  bandaHz: number;
  desvioDb: number; // negativo = falta, positivo = excesso
  confianca: 'alta' | 'media';
  corteProtetivoDb: number; // <= 0: quanto cortar para proteger
  descricao: string;
}

function mediana(vals: number[]): number {
  if (!vals.length) return 0;
  const ordenado = [...vals].sort((a, b) => a - b);
  const meio = Math.floor(ordenado.length / 2);
  return ordenado.length % 2
    ? ordenado[meio]
    : (ordenado[meio - 1] + ordenado[meio]) / 2;
}

function media(vals: number[]): number {
  return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
}

/**
 * Detecta anomalias comparando cada banda com a vizinhança (±2 bandas)
 * e as regiões (graves/médios/agudos) entre si. Desvios pequenos são
 * normais (sala, posição do microfone) — só desvios grandes viram
 * anomalia, e sempre como sintoma com confiança declarada.
 */
export function detectarAnomalias(respostaDb: number[]): Anomalia[] {
  const anomalias: Anomalia[] = [];
  const n = respostaDb.length;
  if (n < 8) return anomalias;

  for (let i = 0; i < n; i += 1) {
    const vizinhos: number[] = [];
    for (let j = Math.max(0, i - 2); j <= Math.min(n - 1, i + 2); j += 1) {
      if (j !== i) vizinhos.push(respostaDb[j]);
    }
    const desvio = respostaDb[i] - mediana(vizinhos);
    const hz = Math.round(freqDaBanda(i, n));
    if (desvio <= -10) {
      anomalias.push({
        tipo: 'banda-fraca',
        bandaHz: hz,
        desvioDb: Math.round(desvio * 10) / 10,
        confianca: desvio <= -14 ? 'alta' : 'media',
        corteProtetivoDb: 0,
        descricao: `Banda de ~${hz} Hz muito abaixo das vizinhas (${desvio.toFixed(1)} dB): pode ser falante fraco nessa faixa ou cancelamento da sala.`,
      });
    } else if (desvio >= 10) {
      anomalias.push({
        tipo: 'banda-excesso',
        bandaHz: hz,
        desvioDb: Math.round(desvio * 10) / 10,
        confianca: desvio >= 14 ? 'alta' : 'media',
        corteProtetivoDb: -4,
        descricao: `Banda de ~${hz} Hz muito acima das vizinhas (+${desvio.toFixed(1)} dB): ressonância ou excesso que cansa o ouvido; a correção aplica corte de proteção nessa região.`,
      });
    }
  }

  const graves = media(respostaDb.slice(0, Math.floor(n * 0.25)));
  const medios = media(respostaDb.slice(Math.floor(n * 0.33), Math.floor(n * 0.66)));
  const agudos = media(respostaDb.slice(Math.floor(n * 0.75)));

  if (medios - agudos >= 12) {
    anomalias.push({
      tipo: 'tweeter-fraco',
      bandaHz: Math.round(freqDaBanda(Math.floor(n * 0.85), n)),
      desvioDb: Math.round((agudos - medios) * 10) / 10,
      confianca: medios - agudos >= 16 ? 'alta' : 'media',
      corteProtetivoDb: 0,
      descricao:
        'Agudos muito abaixo dos médios: pode ser tweeter fraco, desligado ou obstruído. A correção não sobe os agudos para não agravar um tweeter cansado.',
    });
  }
  if (medios - graves >= 12) {
    anomalias.push({
      tipo: 'woofer-fraco',
      bandaHz: Math.round(freqDaBanda(Math.floor(n * 0.12), n)),
      desvioDb: Math.round((graves - medios) * 10) / 10,
      confianca: medios - graves >= 16 ? 'alta' : 'media',
      corteProtetivoDb: 0,
      descricao:
        'Graves muito abaixo dos médios: pode ser woofer fraco ou caixa pequena demais para a sala. A correção não sobe os graves para não forçar o cone.',
    });
  }

  return anomalias;
}

export const EQ_FREQS_PADRAO = [120, 500, 2500, 8000];
export const CORRECAO_MAX_DB = 6;

/**
 * Correção de EQ pessoal: aproxima a resposta da mediana, limitada a
 * ±6 dB por banda do equalizador do site. Onde há anomalia de
 * excesso, o corte protetivo entra junto (o menor dos dois valores).
 */
function suavizar(respostaDb: number[], janela = 5): number[] {
  const metade = Math.floor(janela / 2);
  return respostaDb.map((_, i) =>
    media(
      respostaDb.slice(
        Math.max(0, i - metade),
        Math.min(respostaDb.length, i + metade + 1),
      ),
    ),
  );
}

export function correcaoEq(
  respostaDb: number[],
  anomalias: Anomalia[] = [],
  eqFreqs: number[] = EQ_FREQS_PADRAO,
): number[] {
  const n = respostaDb.length;
  if (!n || !eqFreqs.length) return eqFreqs.map(() => 0);
  const tetos = tetosEq(anomalias, eqFreqs);
  // Suaviza antes de corrigir: o EQ de 4 bandas corrige a tendência
  // da resposta, não cada ondulação fina da medição.
  const suave = suavizar(respostaDb);
  const alvo = mediana(suave);
  // Alvo = curva de estúdio aprovada pelo Julio (2026-12-20): a sala do
  // ouvinte é corrigida PARA o som de referência, não para o plano.
  const ALVO_ESTUDIO_DB = [4, -1, 1.5, 2, 1.5, 1];
  return eqFreqs.map((freq, idx) => {
    // Banda log mais próxima da frequência do filtro.
    let melhor = 0;
    let menorDist = Infinity;
    for (let i = 0; i < n; i += 1) {
      const dist = Math.abs(Math.log2(freqDaBanda(i, n) / freq));
      if (dist < menorDist) {
        menorDist = dist;
        melhor = i;
      }
    }
    const vizinhas = suave.slice(
      Math.max(0, melhor - 1),
      Math.min(n, melhor + 2),
    );
    let ganho = alvo + (ALVO_ESTUDIO_DB[idx] ?? 0) - media(vizinhas);
    ganho = Math.max(-CORRECAO_MAX_DB, Math.min(CORRECAO_MAX_DB, ganho));
    // Teto de proteção da banda (falante sofrendo não recebe boost;
    // excesso recebe o corte protetivo no filtro mais próximo).
    ganho = Math.min(ganho, tetos[idx]);
    return Math.round(ganho * 10) / 10;
  });
}

/** Índice do filtro do EQ mais próximo (em oitavas) de uma frequência. */
function filtroMaisProximo(freqHz: number, eqFreqs: number[]): number {
  let melhor = 0;
  let menorDist = Infinity;
  eqFreqs.forEach((freq, idx) => {
    const dist = Math.abs(Math.log2(freqHz / freq));
    if (dist < menorDist) {
      menorDist = dist;
      melhor = idx;
    }
  });
  return melhor;
}

/**
 * Tetos de ganho TOTAL (preset + EQ pessoal) por banda do EQ,
 * derivados das anomalias. Sem anomalia, o teto é 12 (o teto geral
 * do total). Falante sofrendo (tweeter/woofer fraco) tem teto 0 —
 * nenhum preset pode forçar a região que já sofre. Banda fraca:
 * teto +2 com confiança alta, 0 com confiança média (pode ser nulo
 * de sala; boost ali só gasta headroom). Excesso: teto igual ao
 * corte protetivo, sempre no filtro mais próximo.
 */
export function tetosEq(
  anomalias: Anomalia[] = [],
  eqFreqs: number[] = EQ_FREQS_PADRAO,
): number[] {
  const tetos = eqFreqs.map(() => 12);
  for (const a of anomalias) {
    if (a.tipo === 'tweeter-fraco' || a.tipo === 'woofer-fraco') {
      eqFreqs.forEach((freq, idx) => {
        const regiao =
          a.tipo === 'tweeter-fraco' ? freq >= 4000 : freq <= 200;
        if (regiao) tetos[idx] = Math.min(tetos[idx], 0);
      });
    } else if (a.tipo === 'banda-fraca') {
      const idx = filtroMaisProximo(a.bandaHz, eqFreqs);
      tetos[idx] = Math.min(tetos[idx], a.confianca === 'alta' ? 2 : 0);
    } else if (a.tipo === 'banda-excesso' && a.corteProtetivoDb < 0) {
      const idx = filtroMaisProximo(a.bandaHz, eqFreqs);
      tetos[idx] = Math.min(tetos[idx], a.corteProtetivoDb);
    }
  }
  return tetos;
}

/** Índice de planicidade 0–100: 100 = resposta perfeitamente plana. */
export function indicePlanicidade(respostaDb: number[]): number {
  if (!respostaDb.length) return 0;
  const med = media(respostaDb);
  const variancia =
    respostaDb.reduce((acc, v) => acc + (v - med) * (v - med), 0) /
    respostaDb.length;
  const desvio = Math.sqrt(variancia);
  return Math.max(0, Math.min(100, Math.round(100 - desvio * 9)));
}

/**
 * Aplica ganhos de EQ sobre a resposta medida, interpolando entre as
 * frequências dos filtros em escala log — como os filtros reais do
 * site se comportam (sem degraus entre bandas).
 */
export function aplicarCorrecao(
  respostaDb: number[],
  ganhosDb: number[],
  eqFreqs: number[] = EQ_FREQS_PADRAO,
): number[] {
  const n = respostaDb.length;
  if (!n || !eqFreqs.length) return [...respostaDb];
  return respostaDb.map((v, i) => {
    const f = Math.log2(freqDaBanda(i, n));
    const pontos = eqFreqs.map((freq, idx) => ({
      f: Math.log2(freq),
      g: ganhosDb[idx] ?? 0,
    }));
    let ganho: number;
    if (f <= pontos[0].f) {
      ganho = pontos[0].g;
    } else if (f >= pontos[pontos.length - 1].f) {
      ganho = pontos[pontos.length - 1].g;
    } else {
      ganho = pontos[pontos.length - 1].g;
      for (let k = 0; k < pontos.length - 1; k += 1) {
        if (f >= pontos[k].f && f <= pontos[k + 1].f) {
          const t = (f - pontos[k].f) / (pontos[k + 1].f - pontos[k].f);
          ganho = pontos[k].g + t * (pontos[k + 1].g - pontos[k].g);
          break;
        }
      }
    }
    return v + ganho;
  });
}
