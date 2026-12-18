import { SUPABASE_ANON_KEY } from '@/data/site';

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

// ─── Re-ranking dos candidatos ────────────────────────────────────────
//
// A Edge Function devolve candidatos na ordem da busca pública, que
// mistura clipe original, lyric video, cover e live. Aqui buscamos
// título + canal de cada candidato (oEmbed público do YouTube) e
// reordenamos com critérios de "clipe original":
// - canal oficial do artista / Topic / VEVO pesa mais;
// - título com a música exata e "official video" pesa mais;
// - cover, live, remix, lyric, karaoke etc. perdem pontos.
// Se o oEmbed falhar, mantém a ordem original (nunca piora).

function normalizeText(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const BAD_TERMS: Array<[string, number]> = [
  ['cover', 60], ['live', 45], ['remix', 40], ['sped up', 60],
  ['slowed', 60], ['nightcore', 60], ['karaoke', 70], ['instrumental', 50],
  ['reaction', 70], ['tutorial', 70], ['lyric', 20], ['8d audio', 60],
  ['full album', 50], ['tribute', 50], ['in the style of', 60], ['loop', 40],
  ['how to play', 70], ['chipmunk', 60],
];

function scoreCandidate(
  videoTitle: string,
  channel: string,
  artist: string,
  title: string,
  version: string,
  position: number,
): number {
  const t = normalizeText(videoTitle);
  const c = normalizeText(channel);
  const a = normalizeText(artist);
  const s = normalizeText(title);
  const v = normalizeText(version || '');
  let score = Math.max(0, 10 - position);

  if (a && c === a) score += 60;
  else if (a && c.includes('topic') && c.includes(a)) score += 55;
  else if (c.includes('vevo')) score += 45;
  else if (a && c.includes(a)) score += 35;

  if (s && t.includes(s)) score += 40;
  const tokens = s.split(' ').filter((w) => w.length > 2);
  if (tokens.length > 0) {
    score += 30 * (tokens.filter((w) => t.includes(w)).length / tokens.length);
  }
  if (a && t.includes(a)) score += 20;

  if (t.includes('official video') || t.includes('music video') || t.includes('official audio')) {
    score += 25;
  } else if (t.includes('official')) {
    score += 15;
  }

  for (const [term, penalty] of BAD_TERMS) {
    if (!t.includes(term)) continue;
    // Versão pedida (ex.: a faixa é "Live" ou "Remix") não é penalizada.
    if (v && v.includes(term)) continue;
    score -= penalty;
  }

  return score;
}

async function rerankCandidates(
  ids: string[],
  artist: string,
  title: string,
  version?: string,
): Promise<string[]> {
  const top = ids.slice(0, 8);
  const rest = ids.slice(8);
  try {
    const enriched = await Promise.all(
      top.map(async (id, position) => {
        try {
          const resp = await fetch(
            `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${id}&format=json`,
          );
          if (!resp.ok) return { id, score: Math.max(0, 10 - position) };
          const data = (await resp.json()) as { title?: string; author_name?: string };
          return {
            id,
            score: scoreCandidate(data.title || '', data.author_name || '', artist, title, version || '', position),
          };
        } catch {
          return { id, score: Math.max(0, 10 - position) };
        }
      }),
    );
    enriched.sort((x, y) => y.score - x.score);
    return [...enriched.map((e) => e.id), ...rest];
  } catch {
    return ids;
  }
}

export function isValidVideoId(id: string): boolean {
  if (!id || id.length !== 11) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(id);
}

/**
 * Busca vídeos do YouTube para uma faixa usando a Edge Function já
 * existente (`youtube-search`). A chave do YouTube fica no servidor da
 * função; o site só envia artista/título e recebe IDs públicos.
 * Resultados são deduplicados e cacheados em memória para o hero e o
 * Player Visual não repetirem a mesma busca.
 */
export async function findYouTubeVideo(
  artist: string,
  title: string,
  version?: string,
): Promise<string[]> {
  const cleanArtist = (artist || '').trim();
  const cleanTitle = (title || '').trim();
  if (!cleanArtist && !cleanTitle) return [];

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
      const ranked = ids.length > 1 ? await rerankCandidates(ids, cleanArtist, cleanTitle, version) : ids;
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
