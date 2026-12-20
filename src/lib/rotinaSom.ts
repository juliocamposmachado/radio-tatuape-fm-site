/**
 * Rotina do som do ouvinte (Julio, 2026-12-20).
 *
 * "Pesquisar no navegador se a pessoa ouve alto, entregar a mesma
 * equalização que ela já é acostumada" — o site aprende a rotina de
 * escuta DESTE navegador (altura/volume por período do dia e preset
 * mais usado) e devolve "o som de sempre" na visita seguinte.
 *
 * Tudo fica no localStorage deste aparelho: nada sai daqui sem o
 * consentimento de analytics já existente. A rotina nunca passa por
 * cima da escolha manual: se o ouvinte mexer no volume, manda ele.
 */

const ROTINA_KEY = 'tatuape-rotina-som-v1';

export type Periodo = 'madrugada' | 'manha' | 'tarde' | 'noite';

interface AmostraVolume {
  periodo: Periodo;
  volume: number;
  ts: number;
}

interface RotinaSom {
  v: 1;
  amostras: AmostraVolume[];
  presets: Record<string, number>;
  visitas: number;
  ultimaVisita: number;
}

function periodoDe(agora = new Date()): Periodo {
  const h = agora.getHours();
  if (h < 6) return 'madrugada';
  if (h < 12) return 'manha';
  if (h < 18) return 'tarde';
  return 'noite';
}

function ler(): RotinaSom {
  try {
    const raw = window.localStorage.getItem(ROTINA_KEY);
    if (raw) {
      const p = JSON.parse(raw) as RotinaSom;
      if (p && p.v === 1 && Array.isArray(p.amostras)) return p;
    }
  } catch {
    /* sem persistência: rotina vazia */
  }
  return { v: 1, amostras: [], presets: {}, visitas: 0, ultimaVisita: 0 };
}

function gravar(r: RotinaSom): void {
  try {
    window.localStorage.setItem(ROTINA_KEY, JSON.stringify(r));
  } catch {
    /* modo privado etc.: segue sem lembrar */
  }
}

/** Registra o volume que o ouvinte deixou tocando (amostra leve). */
export function registrarVolumeRotina(volume: number): void {
  if (!Number.isFinite(volume) || volume <= 0) return;
  const r = ler();
  r.amostras.push({ periodo: periodoDe(), volume, ts: Date.now() });
  // Memória curta e leve: últimas 60 amostras bastam para a rotina.
  r.amostras = r.amostras.slice(-60);
  gravar(r);
}

/** Conta o uso de um preset de equalização. */
export function registrarPresetRotina(preset: string): void {
  const r = ler();
  r.presets[preset] = (r.presets[preset] ?? 0) + 1;
  gravar(r);
}

/** Marca uma visita (para saber se já é ouvinte de rotina). */
export function registrarVisitaRotina(): void {
  const r = ler();
  r.visitas += 1;
  r.ultimaVisita = Date.now();
  gravar(r);
}

function mediana(valores: number[]): number | null {
  if (valores.length === 0) return null;
  const ordenado = [...valores].sort((a, b) => a - b);
  const meio = Math.floor(ordenado.length / 2);
  return ordenado.length % 2 === 1
    ? ordenado[meio]
    : (ordenado[meio - 1] + ordenado[meio]) / 2;
}

/**
 * O volume de sempre neste período do dia (mediana das amostras).
 * Exige pelo menos 3 amostras no período — rotina se prova com
 * repetição, não com um clique. Retorna null sem rotina formada.
 */
export function volumeDeSempre(): number | null {
  const r = ler();
  const periodo = periodoDe();
  const doPeriodo = r.amostras.filter((a) => a.periodo === periodo).map((a) => a.volume);
  if (doPeriodo.length >= 3) return mediana(doPeriodo);
  const todas = r.amostras.map((a) => a.volume);
  if (todas.length >= 5) return mediana(todas);
  return null;
}

/** O preset de equalização mais usado por este ouvinte. */
export function presetDeSempre(): string | null {
  const r = ler();
  const entradas = Object.entries(r.presets).sort((a, b) => b[1] - a[1]);
  if (entradas.length === 0 || entradas[0][1] < 3) return null;
  return entradas[0][0];
}

/** Resumo da rotina para exibição ("seu som de sempre"). */
export function resumoRotina(): { visitas: number; volume: number | null; preset: string | null } {
  const r = ler();
  return { visitas: r.visitas, volume: volumeDeSempre(), preset: presetDeSempre() };
}
