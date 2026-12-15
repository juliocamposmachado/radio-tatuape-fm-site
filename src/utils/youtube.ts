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
      if (ids.length > 0) videoCache.set(cacheKey, ids);
      return ids;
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
