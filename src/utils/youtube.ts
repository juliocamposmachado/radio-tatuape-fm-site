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

// ─── Ritmo sem pressa (Julio, 2026-12-20) ──────────────────────────
// "Tem que deixar o tempo de pedido de pesquisa maior senão a gente
// vai ser banido": busca que voltou vazia também é lembrada (cache
// negativo de 30 min, persistido no navegador) — faixa sem clipe não
// vira rajada de pedidos ao YouTube a cada poucos segundos.
const NEG_CACHE_KEY = 'tatuape-clipe-sem-resultado-v1';
const POS_CACHE_KEY = 'tatuape-clipe-verificado-v1';
const NEG_TTL_MS = 30 * 60 * 1000;

function lerCachePersistido(chave: string): Record<string, { ids: string[]; ts: number }> {
  try {
    const raw = window.localStorage.getItem(chave);
    return raw ? (JSON.parse(raw) as Record<string, { ids: string[]; ts: number }>) : {};
  } catch {
    return {};
  }
}

function gravarCachePersistido(chave: string, dados: Record<string, { ids: string[]; ts: number }>): void {
  try {
    window.localStorage.setItem(chave, JSON.stringify(dados));
  } catch {
    /* sem persistência: vale o cache em memória */
  }
}

function cacheNegativoFresco(cacheKey: string): boolean {
  const neg = lerCachePersistido(NEG_CACHE_KEY);
  const item = neg[cacheKey];
  return Boolean(item && Date.now() - item.ts < NEG_TTL_MS);
}

function lembrarResultado(cacheKey: string, ids: string[]): void {
  if (ids.length > 0) {
    const pos = lerCachePersistido(POS_CACHE_KEY);
    pos[cacheKey] = { ids, ts: Date.now() };
    gravarCachePersistido(POS_CACHE_KEY, pos);
  } else {
    const neg = lerCachePersistido(NEG_CACHE_KEY);
    neg[cacheKey] = { ids: [], ts: Date.now() };
    gravarCachePersistido(NEG_CACHE_KEY, neg);
  }
}

function resultadoLembrado(cacheKey: string): string[] | null {
  const pos = lerCachePersistido(POS_CACHE_KEY);
  if (pos[cacheKey]?.ids?.length) return pos[cacheKey].ids;
  return null;
}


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
  // Versão em outro idioma não é a faixa da rádio (ex.: "Versión en
  // Español" de Caleidoscópio venceu o clipe oficial PT na auditoria
  // de 2026-12-18). Só vale se a própria faixa for essa versão.
  ['en espanol', 60], ['em espanhol', 60], ['spanish version', 60],
  ['english version', 50], ['versao em ingles', 50], ['version anglaise', 50],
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

/**
 * Marcadores de versão ao vivo (cidade) no título da faixa:
 * "(Landover, MD - May 28, 2025)", "(Live in Zürich, ...)",
 * "(Toronto, Canada - April 24, 2025)". Devolve os tokens da cidade.
 * Sem marcador, a faixa é a versão de estúdio.
 */
export function liveCityMarkers(text: string): Set<string> {
  const markers = new Set<string>();
  const parens = (text || '').match(/\(([^()]*)\)/g) || [];
  for (const p of parens) {
    const inner = p.slice(1, -1);
    const liveIn = inner.match(/live\s+in\s+([^,)]+)/i);
    const hasYear = /(19|20)\d{2}/.test(inner);
    let cityPart = '';
    if (liveIn) cityPart = liveIn[1];
    else if (hasYear && inner.includes(',')) cityPart = inner.split(',')[0];
    else if (hasYear && /\blive\b/i.test(inner)) cityPart = inner.replace(/\blive\b/gi, '');
    for (const tok of tokens(cityPart)) {
      if (tok.length >= 3 && !['live', 'the', 'in'].includes(tok)) markers.add(tok);
    }
  }
  return markers;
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

  // Portão da versão ao vivo (Julio, 2026-12-18 21:02 — Metallica de
  // Landover com clipe em outro ritmo): faixa com cidade/data no
  // título só aceita candidato da MESMA cidade; faixa de estúdio
  // penaliza candidato com cara de show datado.
  const markers = liveCityMarkers(`${title} (${version || ''})`);
  const candTokens = new Set(tokens(videoTitle));
  if (markers.size > 0) {
    const sameCity = [...markers].some((m) => candTokens.has(m));
    if (!sameCity) return -140; // outra versão: ritmo diferente
    score += 30;
  } else if (/\([^()]*(19|20)\d{2}[^()]*\)/.test(videoTitle) && videoTitle.includes(',')) {
    score -= 70;
  }

  return score;
}

const MIN_SCORE = 50;

// Pontuação do candidato aprovado, para o player afrouxar a régua de
// duração só em clipe oficial de alta confiança (ver
// isDurationCompatible). Clipe do mapa verificado entra com 999.
const scoreById = new Map<string, number>();

export function getCandidateScore(id: string): number {
  return scoreById.get(id) ?? 0;
}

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
    for (const e of passed) scoreById.set(e.id, e.score);
    // Nenhum candidato convincente: vazio (o site mostra o logo).
    // Clipe errado no fundo é pior que nenhum clipe.
    return passed.map((e) => e.id);
  } catch {
    return ids;
  }
}

export interface TrackInfo {
  /** Duração real da faixa no catálogo (0 = desconhecida). */
  duration: number;
  /**
   * ID exato do vídeo de onde o MP3 da biblioteca foi baixado, quando a
   * biblioteca guarda essa identidade (URL no comentário ou [id] no nome
   * do arquivo). É o casamento perfeito: o clipe é a fonte do áudio.
   */
  videoId: string;
  /**
   * Ajuste de sincronia do clipe exato (segundos): intro do vídeo
   * diferente da do MP3, medido por impressão digital do áudio.
   * 0 quando o vídeo é a fonte direta do MP3.
   */
  videoOffset: number;
  /** Grade de batidas do clipe (marcadores de ritmo): BPM e fase. */
  ritmoBpm: number;
  ritmoFase: number;
  /**
   * Padrão do site (Julio, 2026-12-19): só toca clipe que preenche a
   * tela, não corta elementos, fica bom em baixa resolução e está
   * sincronizado (offset medido < 0,6s). Fora do padrão → vídeo da casa.
   */
  padraoOk: boolean;
  /** Proporção real do clipe (4:3 = 1.333, 16:9 = 1.778). O site se
   * adapta ao clipe (Julio, 2026-12-20): quadro no formato nativo,
   * fundo desfocado do próprio clipe, nada cortado. */
  aspect: number;
  /**
   * Clipes comprovados errados para ESTA faixa (lista de não usar,
   * clipes-rejeitados.json na VM): nunca exibir de novo.
   */
  rejeitados: string[];
}

const infoCache = new Map<string, Promise<TrackInfo>>();

/** fetch com teto de tempo: rede pendurada não pode travar o clipe. */
async function fetchWithTimeout(url: string, init?: RequestInit, ms = 8000): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Dados da faixa no catálogo da Jukebox (servidor da rádio): duração
 * real e, quando a biblioteca sabe, o vídeo exato de origem do MP3.
 */
export function getTrackInfo(artist: string, title: string): Promise<TrackInfo> {
  const key = `${normalizeText(artist)}|${normalizeText(title)}`;
  const cached = infoCache.get(key);
  if (cached) return cached;
  const promise = (async (): Promise<TrackInfo> => {
    const empty: TrackInfo = { duration: 0, videoId: '', videoOffset: 0, ritmoBpm: 0, ritmoFase: 0, padraoOk: false, aspect: 16 / 9, rejeitados: [] };
    try {
      const q = encodeURIComponent(`${artist} ${title}`.trim());
      const resp = await fetchWithTimeout(`${JUKEBOX_API_URL}/catalog?q=${q}`);
      if (!resp.ok) return empty;
      const data = (await resp.json()) as {
        tracks?: Array<{
          artist?: string;
          title?: string;
          duration?: number;
          video_id?: string | null;
          video_offset?: number | null;
          ritmo_bpm?: number | null;
          ritmo_fase?: number | null;
          padrao_ok?: boolean | null;
          clipe_aprovado?: boolean | null;
          padrao?: { sincronizado?: boolean; aspect?: number } | null;
          clipes_rejeitados?: string[] | null;
        }>;
      };
      const tracks = data.tracks || [];
      const toInfo = (tr: (typeof tracks)[number]): TrackInfo => ({
        duration: tr.duration && tr.duration > 0 ? tr.duration : 0,
        videoId: tr.video_id && isValidVideoId(tr.video_id) ? tr.video_id : '',
        videoOffset:
          typeof tr.video_offset === 'number' && Number.isFinite(tr.video_offset)
            ? tr.video_offset
            : 0,
        ritmoBpm:
          typeof tr.ritmo_bpm === 'number' && Number.isFinite(tr.ritmo_bpm) && tr.ritmo_bpm > 0
            ? tr.ritmo_bpm
            : 0,
        ritmoFase:
          typeof tr.ritmo_fase === 'number' && Number.isFinite(tr.ritmo_fase)
            ? tr.ritmo_fase
            : 0,
        // Regra nova (Julio, 2026-12-20): exibível = clipe exato +
        // sincronizado, em QUALQUER formato — o site se adapta ao
        // clipe, não o contrário.
        padraoOk:
          tr.padrao_ok === true ||
          (tr.clipe_aprovado === true && tr.padrao?.sincronizado === true),
        aspect:
          typeof tr.padrao?.aspect === 'number' && tr.padrao.aspect > 0.5
            ? tr.padrao.aspect
            : 16 / 9,
        rejeitados: Array.isArray(tr.clipes_rejeitados)
          ? tr.clipes_rejeitados.filter((x) => typeof x === 'string' && isValidVideoId(x))
          : [],
      });
      const aS = squash(artist);
      const sS = squash(title);
      for (const tr of tracks) {
        if (squash(tr.artist || '') === aS && squash(tr.title || '') === sS) {
          return toInfo(tr);
        }
      }
      // Título-base + versão compatível: "Sad But True (Landover, MD -
      // May 28, 2025)" casa com a entrada de Landover do catálogo,
      // nunca com a de estúdio ou de outra cidade.
      const baseTitle = (t: string) =>
        squash(
          (t || '')
            .replace(/\(([^()]*)\)/g, ' ')
            .replace(new RegExp(`^${(artist || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*:\\s*`, 'i'), ''),
        );
      const wantBase = baseTitle(title);
      const markers = liveCityMarkers(title);
      for (const tr of tracks) {
        if (squash(tr.artist || '') !== aS && tokenRatio(artist, tr.artist || '') < 0.6) continue;
        if (baseTitle(tr.title || '') !== wantBase) continue;
        if (markers.size > 0) {
          const trTokens = new Set(tokens(tr.title || ''));
          if (![...markers].some((m) => trTokens.has(m))) continue;
        } else if (liveCityMarkers(tr.title || '').size > 0) {
          continue; // faixa de estúdio não casa com entrada ao vivo
        }
        return toInfo(tr);
      }
      // Catálogo com artista vazio (entrada só-título): casa pelo
      // título-base + marcadores de versão, sem exigir o artista.
      for (const tr of tracks) {
        if ((tr.artist || '').trim()) continue;
        if (baseTitle(tr.title || '') !== wantBase) continue;
        if (markers.size > 0) {
          const trTokens = new Set(tokens(tr.title || ''));
          if (![...markers].some((m) => trTokens.has(m))) continue;
        } else if (liveCityMarkers(tr.title || '').size > 0) {
          continue;
        }
        return toInfo(tr);
      }
      for (const tr of tracks) {
        if (
          tokenRatio(artist, tr.artist || '') >= 0.6 &&
          tokenRatio(title, tr.title || '') >= 0.8
        ) {
          return toInfo(tr);
        }
      }
      return empty;
    } catch {
      return empty;
    }
  })();
  infoCache.set(key, promise);
  // Resultado vazio (falha de rede ou faixa fora do catálogo) não fica
  // preso no cache: a próxima tentativa consulta de novo.
  void promise.then((info) => {
    if (!info.videoId && !info.duration && infoCache.get(key) === promise) {
      infoCache.delete(key);
    }
  });
  return promise;
}

/**
 * Duração real da faixa no catálogo da Jukebox (servidor da rádio).
 * Serve de régua para descartar candidato com duração incompatível.
 * Retorna 0 quando não encontra (aí vale só a sanidade 45–780s).
 */
export function getTrackDuration(artist: string, title: string): Promise<number> {
  return getTrackInfo(artist, title).then((info) => info.duration);
}

/**
 * O vídeo pode ser o clipe desta faixa, pela duração?
 *
 * Clipe oficial costuma ter intro/créditos ou edição single, então a
 * duração difere da faixa da rádio: Caleidoscópio (ParalamasVEVO) tem
 * 263s contra 211s da faixa e Wicked Game (official video) 246s
 * contra 287s — a régua fixa de 30s pulava os dois clipes oficiais
 * (auditoria de 2026-12-18). A tolerância cresce com a faixa (22%)
 * e, para candidato oficial de alta confiança (score ≥ 140), vai a
 * 75s. Candidato fraco continua com a régua apertada.
 */
export function isDurationCompatible(
  videoDuration: number,
  trackDuration: number,
  score = 0,
): boolean {
  if (!videoDuration || videoDuration <= 0) return true;
  if (videoDuration < 45 || videoDuration > 780) return false;
  if (!trackDuration || trackDuration <= 0) return true;
  let tolerance = Math.max(30, Math.round(trackDuration * 0.22));
  if (score >= 140) tolerance = Math.max(tolerance, 75);
  return Math.abs(videoDuration - trackDuration) <= tolerance;
}

export function isValidVideoId(id: string): boolean {
  if (!id || id.length !== 11) return false;
  return /^[a-zA-Z0-9_-]{11}$/.test(id);
}

/**
 * Clipe exato da faixa, sem busca: mapa verificado à mão ou o vídeo de
 * origem que a biblioteca guarda (o MP3 foi baixado dele). Retorna ''
 * quando a identidade é desconhecida — aí a busca ranqueada decide.
 */
export async function resolveExactClip(artist: string, title: string): Promise<string> {
  const info = await getTrackInfo(artist, title);
  // Padrão do site (Julio, 2026-12-19): só entra clipe padrão — preenche
  // a tela, sem corte, bom em baixa resolução e sincronizado. Mapa
  // verificado à mão conta como padrão quando há ritmo medido (sync).
  const verified =
    CLIPES_VERIFICADOS[`${normalizeText(artist)}|${normalizeText(title)}`];
  if (
    verified &&
    isValidVideoId(verified) &&
    !info.rejeitados.includes(verified) &&
    (info.padraoOk || info.ritmoBpm > 0)
  ) {
    return verified;
  }
  if (!info.padraoOk) return '';
  return info.rejeitados.includes(info.videoId) ? '' : info.videoId;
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
  skipExact = false,
): Promise<string[]> {
  const cleanArtist = (artist || '').trim();
  const cleanTitle = (title || '').trim();
  if (!cleanArtist && !cleanTitle) return [];

  // Padrão do site (Julio, 2026-12-19): clipe de busca não é clipe
  // padrão (sem medição de tela/sync) — fora do padrão, o site exibe
  // o vídeo da casa. Só o clipe exato padrão toca.
  if (!skipExact) {
    const exact = await resolveExactClip(cleanArtist, cleanTitle);
    if (exact) return [exact];
  }
  return [];

  const cacheKey = `${cleanArtist}|${cleanTitle}|${version || ''}`.toLowerCase();
  const cached = videoCache.get(cacheKey);
  if (cached) return cached;

  const inFlight = searchPromises.get(cacheKey);
  if (inFlight) return inFlight;

  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  if (!supabaseUrl) return [];

  const headers: Record<string, string> = {};
  if (SUPABASE_ANON_KEY) headers.apikey = SUPABASE_ANON_KEY;

  const searchOnce = async (a: string, t: string): Promise<string[]> => {
    const params = new URLSearchParams({ artist: a, title: t });
    if (version) params.set('version', version);
    const response = await fetchWithTimeout(`${supabaseUrl}/functions/v1/youtube-search?${params}`, { headers }, 12000);
    const data: SearchResult = await response
      .json()
      .catch(() => ({ videoIds: [], error: 'parse error', errorType: 'PARSER_ERROR' }));
    if (data.error) {
      console.error('[YOUTUBE SEARCH]', data.errorType || 'ERROR', data.error);
    }
    return (data.videoIds || []).filter(isValidVideoId);
  };

  const promise = (async () => {
    let ids = await searchOnce(cleanArtist, cleanTitle);
    let rankArtist = cleanArtist;
    let rankTitle = cleanTitle;
    if (ids.length === 0) {
      // Metadado sujo ("Boy Harsher / Nude Club" + "Boy Harsher - Fate")
      // faz a busca voltar vazia: tenta de novo com artista simplificado
      // e título sem o artista repetido na frente.
      const simpleArtist = cleanArtist.split('/')[0].trim();
      let simpleTitle = cleanTitle;
      for (const prefix of [cleanArtist, simpleArtist]) {
        const p = `${prefix} - `;
        if (prefix && simpleTitle.toLowerCase().startsWith(p.toLowerCase())) {
          simpleTitle = simpleTitle.slice(p.length).trim();
          break;
        }
      }
      if (simpleArtist !== cleanArtist || simpleTitle !== cleanTitle) {
        ids = await searchOnce(simpleArtist, simpleTitle);
        if (ids.length > 0) {
          rankArtist = simpleArtist;
          rankTitle = simpleTitle;
        }
      }
    }
    const ranked = ids.length > 0 ? await rerankCandidates(ids, rankArtist, rankTitle, version) : ids;
    // Lista de não usar: clipe comprovado errado para esta faixa
    // nunca volta, nem pela busca.
    const fullTitle = version ? `${cleanTitle} (${version})` : cleanTitle;
    const info = await getTrackInfo(cleanArtist, fullTitle);
    const limpos = ranked.filter((id) => !info.rejeitados.includes(id));
    if (limpos.length > 0) videoCache.set(cacheKey, limpos);
    return limpos;
  })()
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
