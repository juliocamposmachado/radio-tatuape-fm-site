import { SUPABASE_ANON_KEY, JUKEBOX_API_URL } from '@/data/site';
import { CLIPES_VERIFICADOS } from '@/data/clipesVerificados';

interface SearchResult {
  videoIds: string[];
  query?: string;
  error?: string;
  errorType?: string;
  cached?: boolean;
  source?: string;
}

const videoCache = new Map<string, string[]>();
const searchPromises = new Map<string, Promise<string[]>>();
const durationCache = new Map<string, Promise<number>>();

// ─── Casamento de clipe v3 (2026-12-18) ───────────────────────────────
//
// Problema relatado pelo Julio: buscar clipe só pelo nome da música não
// bate — a busca devolve clipe de mesmo título de outro artista/versão
// e o site mostra o vídeo errado. Buscar por nome, sozinho, não basta.
// A defesa agora é em camadas:
//
// 1. Mapa de clipes verificados à mão (clipesVerificados.ts): faixa
//    conferida usa o vídeo exato, sem busca.
// 2. Portão do artista: candidato sem evidência do artista (canal ou
//    título) é rejeitado — título igual de outro artista não passa.
//    A comparação ignora espaços ("Night Crawl" casa "NightCrawl").
// 3. Duração real da faixa (catálogo da Jukebox na VM): o player
//    descarta candidato cuja duração difere mais de 30s da faixa.
// 4. Limiar mínimo: sem candidato convincente, devolve vazio e o site
//    mostra o logo — clipe errado é pior que nenhum clipe.

export function normalizeText(s: string): string {
  return (s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' e ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function squash(s: string): string {
  return normalizeText(s).replace(/ /g, '');
}

function tokens(s: string): string[] {
  return normalizeText(s).split(' ').filter((w) => w.length >= 2);
}

function tokenRatio(want: string, inText: string): number {
  const w = tokens(want);
  if (w.length === 0) return 0;
  const t = new Set(tokens(inText));
  return w.filter((x) => t.has(x)).length / w.length;
}

const BAD_TERMS: Array<[string, number]> = [
  ['cover', 60], ['live', 70], ['ao vivo', 70], ['remix', 40],
  ['sped up', 60], ['slowed', 60], ['nightcore', 60], ['karaoke', 70],
  ['instrumental', 50], ['reaction', 70], ['tutorial', 70], ['lyric', 20],
  ['8d audio', 60], ['full album', 50], ['tribute', 50], ['tributo', 50],
  ['in the style of', 60], ['loop', 40], ['how to play', 70],
  ['chipmunk', 60], ['versao', 35], ['acustico', 35], ['acoustic', 35],
  ['parodia', 70], ['mashup', 50],
];

interface ArtistEvidence {
  has: boolean;
  channelExact: boolean;
  channelIncludes: boolean;
  topic: boolean;
  vevo: boolean;
  titleRatio: number;
}

function artistEvidence(videoTitle: string, channel: string, artist: string): ArtistEvidence {
  const aS = squash(artist);
  const cS = squash(channel);
  const tS = squash(videoTitle);
  const c = normalizeText(channel);
  const channelExact = aS.length >= 2 && cS === aS;
  const artistTokens = tokens(artist);
  const channelTokens = new Set(tokens(channel));
  const channelHasArtistTokens =
    artistTokens.length > 0 && artistTokens.every((tok) => channelTokens.has(tok));
  const channelIncludes =
    channelHasArtistTokens || (aS.length >= 3 && cS.includes(aS));
  const topic = c.includes('topic') && channelIncludes;
  const vevo = c.includes('vevo');
  const titleHasArtist = aS.length >= 3 && tS.includes(aS);
  const titleRatio = tokenRatio(artist, videoTitle);
  const has = channelExact || channelIncludes || titleHasArtist || titleRatio >= 0.6;
  return { has, channelExact, channelIncludes, topic, vevo, titleRatio };
}

function scoreCandidate(
  videoTitle: string,
  channel: string,
  artist: string,
  title: string,
  version: string,
  position: number,
): number {
  const t = normalizeText(videoTitle);
  const tS = squash(videoTitle);
  const sS = squash(title);
  const v = normalizeText(version || '');
  let score = Math.max(0, 10 - position);

  const ev = artistEvidence(videoTitle, channel, artist);
  if (artist && !ev.has) return -150; // mesmo título, outro artista: fora
  if (ev.channelExact) score += 70;
  else if (ev.topic) score += 62;
  else if (ev.channelIncludes) score += 50;
  if (ev.vevo) score += 40;
  score += Math.round(25 * ev.titleRatio);

  // Portão do título: mesmo artista, outra música ("Heart of Gold"
  // quando a faixa é "Old Man") também é clipe errado.
  const titleRatio = tokenRatio(title, videoTitle);
  const titleExact = sS.length >= 3 && tS.includes(sS);
  if (title && !titleExact && titleRatio < 0.5) return -120;
  if (titleExact) score += 45;
  score += Math.round(30 * titleRatio);

  if (t.includes('official video') || t.includes('music video')) {
    score += 35;
  } else if (t.includes('official audio')) {
    score += 18;
  } else if (t.includes('official')) {
    score += 15;
  }

  for (const [term, penalty] of BAD_TERMS) {
    if (!t.includes(term)) continue;
    if (v && v.includes(term)) continue; // a faixa É essa versão
    score -= penalty;
  }

  return score;
}

const MIN_SCORE = 50;

async function rerankCandidates(
  ids: string[],
  artist: string,
  title: string,
  version?: string,
): Promise<string[]> {
  const top = ids.slice(0, 12);
  try {
    let enrichedCount = 0;
    const enriched = await Promise.all(
      top.map(async (id, position) => {
        try {
          const resp = await fetch(
            `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`,
          );
          if (!resp.ok) return { id, score: Math.max(0, 10 - position), ok: false };
          const data = (await resp.json()) as { title?: string; author_name?: string };
          enrichedCount++;
          return {
            id,
            score: scoreCandidate(data.title || '', data.author_name || '', artist, title, version || '', position),
            ok: true,
          };
        } catch {
          return { id, score: Math.max(0, 10 - position), ok: false };
        }
      }),
    );
    // Sem nenhum dado do oEmbed, não inventa: mantém a ordem da busca.
    if (enrichedCount === 0) return ids;
    const passed = enriched.filter((e) => e.ok && e.score >= MIN_SCORE);
    passed.sort((x, y) => y.score - x.score);
    // Nenhum candidato convincente: vazio (o site mostra o logo).
    // Clipe errado no fundo é pior que nenhum clipe.
    return passed.map((e) => e.id);
  } catch {
    return ids;
  }
}

/**
 * Duração real da faixa no catálogo da Jukebox (servidor da rádio).
 * Serve de régua para descartar candidato com duração incompatível.
 * Retorna 0 quando não encontra (aí vale só a sanidade 45–780s).
 */
export function getTrackDuration(artist: string, title: string): Promise<number> {
  const key = `${normalizeText(artist)}|${normalizeText(title)}`;
  const cached = durationCache.get(key);
  if (cached) return cached;
  const promise = (async () => {
    try {
      const q = encodeURIComponent(`${artist} ${title}`.trim());
      const resp = await fetch(`${JUKEBOX_API_URL}/catalog?q=${q}`);
      if (!resp.ok) return 0;
      const data = (await resp.json()) as {
        tracks?: Array<{ artist?: string; title?: string; duration?: number }>;
      };
      const aS = squash(artist);
      const sS = squash(title);
      for (const tr of data.tracks || []) {
        if (squash(tr.artist || '') === aS && squash(tr.title || '') === sS) {
          return tr.duration && tr.duration > 0 ? tr.duration : 0;
        }
      }
      for (const tr of data.tracks || []) {
        if (
          tokenRatio(artist, tr.artist || '') >= 0.6 &&
          tokenRatio(title, tr.title || '') >= 0.8
        ) {
          return tr.duration && tr.duration > 0 ? tr.duration : 0;
        }
      }
      return 0;
    } catch {
      return 0;
    }
  })();
  durationCache.set(key, promise);
  return promise;
}

/** O vídeo pode ser o clipe desta faixa, pela duração? */
export function isDurationCompatible(videoDuration: number, trackDuration: number): boolean {
  if (!videoDuration || videoDuration <= 0) return true;
  if (videoDuration < 45 || videoDuration > 780) return false;
  if (!trackDuration || trackDuration <= 0) return true;
  return Math.abs(videoDuration - trackDuration) <= 30;
}

export function isValidVideoId(id: string): boolean {
  if (!id || id.length !== 11) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(id);
}

/**
 * Busca vídeos do YouTube para uma faixa usando a Edge Function já
 * existente (`youtube-search`). A chave do YouTube fica no servidor da
 * função; o site só envia artista/título e recebe IDs públicos.
 * Antes da busca, consulta o mapa de clipes verificados; depois,
 * reordena e filtra os candidatos (portão do artista + limiar).
 */
export async function findYouTubeVideo(
  artist: string,
  title: string,
  version?: string,
): Promise<string[]> {
  const cleanArtist = (artist || '').trim();
  const cleanTitle = (title || '').trim();
  if (!cleanArtist && !cleanTitle) return [];

  const verified =
    CLIPES_VERIFICADOS[`${normalizeText(cleanArtist)}|${normalizeText(cleanTitle)}`];
  if (verified && isValidVideoId(verified)) return [verified];

  const cacheKey = `${cleanArtist}|${cleanTitle}|${version || ''}`.toLowerCase();
  const cached = videoCache.get(cacheKey);
  if (cached) return cached;

  const inFlight = searchPromises.get(cacheKey);
  if (inFlight) return inFlight;

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!supabaseUrl) return [];

  const params = new URLSearchParams({ artist: cleanArtist, title: cleanTitle });
  if (version) params.set('version', version);

  const headers: Record<string, string> = {};
  if (SUPABASE_ANON_KEY) headers.apikey = SUPABASE_ANON_KEY;

  const promise = fetch(`${supabaseUrl}/functions/v1/youtube-search?${params}`, { headers })
    .then(async (response) => {
      const data: SearchResult = await response
        .json()
        .catch(() => ({ videoIds: [], error: 'parse error', errorType: 'PARSER_ERROR' }));

      if (data.error) {
        console.error('[YOUTUBE SEARCH]', data.errorType || 'ERROR', data.error);
      }

      const ids = (data.videoIds || []).filter(isValidVideoId);
      const ranked = ids.length > 0 ? await rerankCandidates(ids, cleanArtist, cleanTitle, version) : ids;
      if (ranked.length > 0) videoCache.set(cacheKey, ranked);
      return ranked;
    })
    .catch((error) => {
      console.error('[YOUTUBE SEARCH] network error', error);
      return [] as string[];
    })
    .finally(() => {
      searchPromises.delete(cacheKey);
    });

  searchPromises.set(cacheKey, promise);
  return promise;
}
