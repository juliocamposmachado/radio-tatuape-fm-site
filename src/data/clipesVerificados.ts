/**
 * Clipes verificados à mão: faixa da biblioteca → vídeo conferido.
 *
 * A busca automática (Edge Function + re-ranking) resolve a maioria das
 * faixas, mas título igual de outro artista ("Old Man", "Lost Highway",
 * "One", "Creep"...) pode enganar qualquer buscador por nome. Quando um
 * clipe é conferido por um humano (ouvinte/Julio/Muse assistindo), ele
 * entra aqui e o site passa a usar exatamente esse vídeo, sem buscar.
 *
 * Chave: "artista|titulo" normalizados (minúsculas, sem acento, sem
 * pontuação, espaços simples). Gere a chave com a mesma normalização de
 * src/utils/youtube.ts (normalizeText).
 */
export const CLIPES_VERIFICADOS: Record<string, string> = {
  // NightCrawl — Lost Highway (Official Video), conferido em 2026-12-18:
  // é o clipe da estrada vermelha que tocou no fundo do site.
  'night crawl|lost highway': 'UnOYse5DYg4',
  'nightcrawl|lost highway': 'UnOYse5DYg4',
};
