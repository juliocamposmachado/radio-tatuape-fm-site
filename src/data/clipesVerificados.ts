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
  // Os Paralamas Do Sucesso — Caleidoscópio (ParalamasVEVO), conferido
  // em 2026-12-18: sem video_id no catálogo, a busca + régua de duração
  // pulava o clipe oficial (263s × 211s da faixa) e caía na versão em
  // espanhol de fã. O mapa garante o oficial PT.
  'os paralamas do sucesso|caleidoscopio': '4oisNXao2qA',
  // Boy Harsher — Fate (Official Video), canal Boy Harsher / Nude Club,
  // conferido em 2026-12-18: o catálogo já traz o video_id exato, mas
  // o mapa cobre a faixa se o catálogo perder a identidade.
  'boy harsher nude club|boy harsher fate': 'hbbbark8k7w',
  'boy harsher|fate': 'hbbbark8k7w',
};
