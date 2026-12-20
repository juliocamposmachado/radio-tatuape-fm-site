/**
 * Bloquinho do Musinho no aparelho do ouvinte (Julio, 2026-12-20).
 *
 * "Ele sobe um bloquinho para o localstorage do ouvinte e guarda a
 * equalização para usar sempre o que ele já configurou. E sempre
 * busca se já existe calibração existente no ouvinte. Ele pode
 * fazer anotações no próprio bloquinho como quiser usar."
 *
 * O bloquinho é um caderno JSON no localStorage:
 *  - calibrações: cada medição com ganhos aplicados e data;
 *  - anotações: o Musinho escreve o que aprendeu daquele ambiente
 *    (ex.: "grave da sala estava alto, segurei 2 dB");
 *  - na entrada, o site lê o bloquinho PRIMEIRO: se já existe
 *    calibração, usa ela na hora — sem medir de novo.
 * Nada sai do aparelho. O ouvinte pode apagar o bloquinho
 * limpando os dados do site.
 */

export const BLOQUINHO_KEY = 'tatuape-bloquinho-musinho-v1';

export interface CalibracaoBloquinho {
  ts: number;
  ganhos: number[];
  origem: 'autonoma' | 'manual';
}

export interface AnotacaoBloquinho {
  ts: number;
  texto: string;
}

export interface Bloquinho {
  versao: 1;
  criadoEm: number;
  calibracoes: CalibracaoBloquinho[];
  anotacoes: AnotacaoBloquinho[];
}

export function lerBloquinho(): Bloquinho | null {
  try {
    const raw = window.localStorage.getItem(BLOQUINHO_KEY);
    if (!raw) return null;
    const b = JSON.parse(raw) as Partial<Bloquinho>;
    if (b.versao !== 1 || !Array.isArray(b.calibracoes) || !Array.isArray(b.anotacoes)) return null;
    return b as Bloquinho;
  } catch {
    return null;
  }
}

export function salvarBloquinho(b: Bloquinho): void {
  try {
    window.localStorage.setItem(BLOQUINHO_KEY, JSON.stringify(b));
  } catch {
    /* sem persistência: vale só nesta sessão */
  }
}

export function bloquinhoNovo(): Bloquinho {
  return { versao: 1, criadoEm: Date.now(), calibracoes: [], anotacoes: [] };
}

/** Calibração vigente do ouvinte (a última registrada), se existir. */
export function calibracaoExistente(): CalibracaoBloquinho | null {
  const b = lerBloquinho();
  if (!b || b.calibracoes.length === 0) return null;
  return b.calibracoes[b.calibracoes.length - 1];
}

const NOMES_BANDAS = ['grave (punch)', 'corpo', 'presença', 'clareza', 'brilho', 'ar'];

/** O Musinho anota o que aprendeu do ambiente, em linguagem de gente. */
export function anotarCalibracao(ganhos: number[], origem: 'autonoma' | 'manual'): void {
  const b = lerBloquinho() ?? bloquinhoNovo();
  b.calibracoes.push({ ts: Date.now(), ganhos, origem });
  if (b.calibracoes.length > 24) b.calibracoes = b.calibracoes.slice(-24);

  const partes: string[] = [];
  ganhos.forEach((g, i) => {
    if (Math.abs(g) >= 1.5) {
      partes.push(
        g > 0
          ? `${NOMES_BANDAS[i] ?? `banda ${i + 1}`} precisou de +${g.toFixed(1)} dB`
          : `${NOMES_BANDAS[i] ?? `banda ${i + 1}`} estava sobrando, segurei ${g.toFixed(1)} dB`,
      );
    }
  });
  const texto =
    partes.length > 0
      ? `Calibrei seu ambiente para o som dos estúdios da Rádio Tatuapé FM: ${partes.join('; ')}. Guardado para usar sempre.`
      : 'Calibrei seu ambiente: sua sala já estava perto do som dos estúdios da Rádio Tatuapé FM. Ajuste fino guardado.';
  b.anotacoes.push({ ts: Date.now(), texto });
  if (b.anotacoes.length > 48) b.anotacoes = b.anotacoes.slice(-48);
  salvarBloquinho(b);
}
