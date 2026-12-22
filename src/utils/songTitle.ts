/**
 * Central song identification and normalization system.
 *
 * SHOUTcast metadata often arrives with HTML entities, leading dashes,
 * technical junk, and control characters. Some songs come with no separator
 * between artist and title (e.g. "Roxette Listen to Your Heart (Remastered)").
 *
 * This module provides:
 * - normalizeSongTitle(): basic cleanup for display
 * - identifyTrack(): full identification with artist database, version
 *   extraction, and multi-strategy separation
 * - parseSong(): backwards-compatible wrapper around identifyTrack
 */

// ─── HTML entity decoding ─────────────────────────────────────────────

const HTML_ENTITIES: Record<string, string> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&apos;': "'",
  '&#39;': "'",
  '&#x27;': "'",
  '&#x2F;': '/',
  '&#47;': '/',
  '&nbsp;': ' ',
};

function decodeHtmlEntities(input: string): string {
  let out = input;
  for (const [entity, char] of Object.entries(HTML_ENTITIES)) {
    out = out.split(entity).join(char);
  }
  out = out.replace(/&#x([0-9a-fA-F]+);/g, (_, hex) =>
    String.fromCodePoint(parseInt(hex, 16))
  );
  out = out.replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
  return out;
}

// ─── Basic cleanup functions ──────────────────────────────────────────

function removeTechnicalJunk(input: string): string {
  let out = input;
  // Sufixo [videoId] do download (Julio, 2026-12-22: "nomes sujos"):
  // o ID entre colchetes no fim do título não aparece na tela.
  out = out.replace(/\s*\[[A-Za-z0-9_-]{11}\]\s*$/, '');
  out = out.replace(/\.(mp3|wav|flac|aac|ogg|m4a)$/i, '');
  out = out.replace(/\s*\([^)]*#{2,}[^)]*\)\s*/g, ' ');
  out = out.replace(/\s*\([^)]*-{3,}[^)]*\)\s*/g, ' ');
  out = out.replace(/\s*\(\s*\d+\s*\)\s*/g, ' ');
  out = out.replace(/#{2,}/g, ' ');
  out = out.replace(/-{3,}/g, ' ');
  out = out.replace(/^\d{1,3}\s*[-.]\s+/, '');
  return out;
}

function stripLeadingSeparators(input: string): string {
  return input.replace(/^[\s\-=–—_]+/, '');
}

function collapseWhitespace(input: string): string {
  return input.replace(/\s{2,}/g, ' ').trim();
}

function stripControlChars(input: string): string {
  // eslint-disable-next-line no-control-regex
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
}

function fixStrayQuestionMarks(input: string): string {
  let out = input;
  out = out.replace(/\?[\s]*(?=[A-ZÀ-Ý0-9])/g, ' - ');
  out = out.replace(/\?+\s*$/, '');
  return out;
}


// ─── UTF-8 mojibake repair ────────────────────────────────────────────
//
// Some SHOUTcast metadata arrives as UTF-8 bytes that were decoded as
// Windows-1252 upstream, producing mojibake such as "SequÃªncia" for
// "Sequência" and "ï¼" for "？". When those marker characters appear,
// reinterpret the string's Windows-1252 bytes as UTF-8. The fatal decode
// makes this safe: already-correct accented text (e.g. "Sequência")
// fails the strict UTF-8 decode and is returned unchanged.

const WIN1252_REVERSE: Record<string, number> = {
  '€': 0x80, '‚': 0x82, 'ƒ': 0x83, '„': 0x84, '…': 0x85, '†': 0x86,
  '‡': 0x87, 'ˆ': 0x88, '‰': 0x89, 'Š': 0x8a, '‹': 0x8b, 'Œ': 0x8c,
  'Ž': 0x8e, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95,
  '–': 0x96, '—': 0x97, '˜': 0x98, '™': 0x99, 'š': 0x9a, '›': 0x9b,
  'œ': 0x9c, 'ž': 0x9e, 'Ÿ': 0x9f,
};

function repairUtf8Mojibake(input: string): string {
  if (!/[ÃÂïâ]/.test(input)) return input;
  const bytes: number[] = [];
  for (const ch of input) {
    const cp = ch.codePointAt(0) ?? 0;
    if (cp <= 0xff) bytes.push(cp);
    else if (WIN1252_REVERSE[ch] != null) bytes.push(WIN1252_REVERSE[ch]);
    else return input;
  }
  try {
    const decoded = new TextDecoder('utf-8', { fatal: true }).decode(
      new Uint8Array(bytes)
    );
    return decoded.includes('\uFFFD') ? input : decoded;
  } catch {
    return input;
  }
}

function normalizeUnicode(input: string): string {
  return input
    .normalize('NFC')
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/？/g, '?')
    // Pontuação full-width de nomes de arquivo ("Metallica： Sad But
    // True (Landover, MD - May 28, 2025)") vira ASCII.
    .replace(/：/g, ':')
    .replace(/（/g, '(')
    .replace(/）/g, ')')
    .replace(/，/g, ',')
    .replace(/－/g, '-');
}

export function normalizeSongTitle(raw: string): string {
  if (!raw || raw === 'N/A') return '';
  let title = raw;
  title = decodeHtmlEntities(title);
  title = repairUtf8Mojibake(title);
  title = normalizeUnicode(title);
  title = stripControlChars(title);
  title = removeTechnicalJunk(title);
  title = fixStrayQuestionMarks(title);
  title = stripLeadingSeparators(title);
  title = collapseWhitespace(title);
  return title;
}

// ─── Artist database ──────────────────────────────────────────────────
//
// Used to identify artists when there's no separator between artist and
// title. If the song string starts with a known artist name, we can split
// there. This is not a closed list — the separator-based strategy runs first.

const ARTIST_DATABASE: string[] = [
  // Rock classics
  'Black Sabbath', 'Pink Floyd', 'Iron Maiden', 'Metallica', 'ACDC', 'AC/DC',
  'Bon Jovi', 'Queen', 'Scorpions', 'Deep Purple', 'Led Zeppelin',
  'Judas Priest', 'Whitesnake', 'Europe', 'Def Leppard', "Guns N' Roses",
  "Guns N Roses", 'Aerosmith', 'Journey', 'Kiss', 'Van Halen',
  'Roxette', 'The Rolling Stones', 'The Beatles', 'The Who', 'The Doors',
  'U2', 'Dire Straits', 'Eagles', 'Fleetwood Mac', 'Creedence Clearwater Revival',
  'CCR', 'Rainbow', 'Ozzy Osbourne', 'Dio', 'Motorhead', 'Motörhead',
  'Slayer', 'Megadeth', 'Anthrax', 'Testament', 'Death', 'Cannibal Corpse',
  'Slipknot', 'System of a Down', 'Linkin Park', 'Nirvana', 'Pearl Jam',
  'Soundgarden', 'Alice in Chains', 'Stone Temple Pilots', 'Foo Fighters',
  'Radiohead', 'Oasis', 'Blur', 'The Smashing Pumpkins', 'Rage Against the Machine',
  'Red Hot Chili Peppers', 'Green Day', 'The Offspring', 'Blink 182',
  'Paramore', 'Evanescence', 'Within Temptation', 'Nightwish',
  // Brazilian rock
  'Sepultura', 'Angra', 'Raimundos', 'Legiao Urbana', 'Legião Urbana',
  'Rita Lee', 'Os Paralamas do Sucesso', 'Titãs', 'Barao Vermelho', 'Barão Vermelho',
  'Capital Inicial', 'Nenhum de Nos', 'Nenhum de Nós', 'Skank', 'Jota Quest',
  'Pitty', 'CSS', 'Detonautas', 'Supla',
  // Classic/pop rock
  'Dire Straits', 'Chris Rea', 'Mark Knopfler', 'Eric Clapton', 'Sting',
  'Phil Collins', 'Genesis', 'Peter Gabriel', 'David Bowie', 'Lou Reed',
  'Velvet Underground', 'Tom Petty', 'Bob Seger', 'John Mellencamp',
  'Bruce Springsteen', 'Bob Dylan', 'Neil Young', 'Jackson Browne',
  'Steve Miller Band', 'Boston', 'Foreigner', 'Styx', 'REO Speedwagon',
  'Kansas', 'Heart', 'Pat Benatar', 'Blondie', 'The Cars', 'Cheap Trick',
  'Ted Nugent', 'Motley Crue', 'Mötley Crüe', 'Poison', 'Cinderella',
  'Ratt', 'Warrant', 'Great White', 'Slaughter', 'Dokken', 'Winger',
  'Stryper', 'Twisted Sister', 'Quiet Riot', 'Accept', 'Grave Digger',
  'Running Wild', 'Helloween', 'Gamma Ray', 'Blind Guardian', 'Iced Earth',
  'Hammerfall', 'HammerFall', 'Manowar', 'Sabaton', 'Powerwolf',
  // More
  'The Eagles', 'ELO', 'Electric Light Orchestra', 'Supertramp', 'Jethro Tull',
  'Yes', 'Genesis', 'King Crimson', 'Emerson Lake and Palmer',
  'Rush', 'Dream Theater', 'Tool', 'Mastodon', 'Gojira',
  'Henrique e Juliano', 'El Fother', 'Phonk Time',
];

// ─── Version extraction ───────────────────────────────────────────────

const VERSION_PATTERNS = [
  /\(([^)]*(?:remaster|remix|live|acoustic|unplugged|demo|radio edit|single version|album version|extended|bonus track|rare|previously unreleased|orchestral|symphonic|instrumental)[^)]*)\)/gi,
  /\[([^\]]*(?:remaster|remix|live|acoustic|unplugged|demo|radio edit|single version|album version|extended|bonus track)[^\]]*)\]/gi,
];

function extractVersion(text: string): { cleanText: string; version: string } {
  let version = '';
  let cleanText = text;

  for (const pattern of VERSION_PATTERNS) {
    const matches = [...cleanText.matchAll(pattern)];
    if (matches.length > 0) {
      version = matches.map((m) => m[1].trim()).join(', ');
      // Remove the version parentheses from the text
      cleanText = cleanText.replace(pattern, '').trim();
      break;
    }
  }

  // Also detect trailing version keywords without parentheses
  const trailingVersion = cleanText.match(/\s+((?:Remastered|Remix|Live|Acoustic|Unplugged|Demo|Radio Edit|Single Version|Album Version|Extended Version))$/i);
  if (trailingVersion && !version) {
    version = trailingVersion[1].trim();
    cleanText = cleanText.replace(/\s+(?:Remastered|Remix|Live|Acoustic|Unplugged|Demo|Radio Edit|Single Version|Album Version|Extended Version)$/i, '').trim();
  }

  return { cleanText: collapseWhitespace(cleanText), version };
}

// ─── Separator-based splitting ────────────────────────────────────────

const SEPARATORS = [
  ' - ',
  ' – ',
  ' — ',
  '-',
  '–',
  '—',
  '_',
  ':',
];

function looksLikeArtistTitleSplit(before: string, after: string): boolean {
  const b = before.trim();
  const a = after.trim();
  if (b.length < 2 || a.length < 2) return false;
  const startsWithCapital = (s: string) => /^[A-ZÀ-Ý0-9]/.test(s);
  if (!startsWithCapital(b) || !startsWithCapital(a)) return false;
  if (b.length > 60) return false;
  return true;
}

function splitBySeparators(song: string): { artist: string; title: string } | null {
  const clean = song.trim();
  if (!clean) return null;

  for (const sep of SEPARATORS) {
    // Separador dentro de parênteses não separa artista de título:
    // "(Landover, MD - May 28, 2025)" é versão, não fronteira.
    let from = 0;
    while (from < clean.length) {
      const idx = clean.indexOf(sep, from);
      if (idx === -1) break;
      const depth = (clean.slice(0, idx).match(/\(/g) || []).length -
        (clean.slice(0, idx).match(/\)/g) || []).length;
      if (depth > 0) {
        from = idx + sep.length;
        continue;
      }
      const before = clean.slice(0, idx);
      const after = clean.slice(idx + sep.length);
      if (looksLikeArtistTitleSplit(before, after)) {
        return { artist: before.trim(), title: after.trim() };
      }
      from = idx + sep.length;
    }
  }
  return null;
}

/** Título sem o prefixo redundante "Artista:"/"Artista -" repetido. */
function stripArtistPrefix(title: string, artist: string): string {
  if (!artist) return title;
  const esc = artist.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return title.replace(new RegExp(`^${esc}\\s*[:\\-–—]\\s*`, 'i'), '').trim();
}

// ─── Artist database matching ─────────────────────────────────────────

/**
 * Try to match the beginning of the song string against a known artist.
 * Returns the matched artist and the remainder as the title, or null.
 */
function splitByArtistDatabase(song: string): { artist: string; title: string } | null {
  const clean = song.trim();
  if (!clean) return null;

  const lower = clean.toLowerCase().replace(/[''`]/g, "'");

  // Sort artists by length descending so longer names match first
  // (e.g. "Electric Light Orchestra" before "ELO")
  const sorted = [...ARTIST_DATABASE].sort((a, b) => b.length - a.length);

  for (const artist of sorted) {
    const artistLower = artist.toLowerCase().replace(/[''`]/g, "'");
    if (lower.startsWith(artistLower)) {
      // Check that what follows is a title, not a continuation of the artist name
      const remainder = clean.slice(artist.length).trim();
      if (remainder.length < 2) continue;

      // The character right after the artist name should be a space or separator,
      // not part of a longer word
      const nextChar = clean[artist.length] || '';
      if (nextChar !== ' ' && nextChar !== '-' && nextChar !== '–' && nextChar !== '—' && nextChar !== '_' && nextChar !== ':') {
        continue;
      }

      return {
        artist: artist,
        title: remainder.replace(/^[\s\-=–—_:]+/, '').trim(),
      };
    }
  }

  return null;
}

// ─── Word-boundary heuristic for no-separator strings ─────────────────

/**
 * When no separator and no artist database match is found, try to split
 * at the most likely artist-title boundary using capitalization patterns.
 *
 * Heuristic: Artist names typically consist of 1-3 capitalized words at the
 * start. We try splitting after 1, 2, and 3 words and check if the split
 * looks reasonable (both parts start with capitals, both have reasonable length).
 *
 * This is the least reliable strategy, so confidence is LOW.
 */
function splitByWordBoundary(song: string): { artist: string; title: string; words: number } | null {
  const clean = song.trim();
  if (!clean) return null;

  // Need at least 3 words for a split to make sense
  const words = clean.split(/\s+/);
  if (words.length < 3) return null;

  // Try 1, 2, and 3 word artist prefixes
  for (const wordCount of [2, 1, 3]) {
    if (words.length <= wordCount + 1) continue; // Need at least 2 words for title

    const artistPart = words.slice(0, wordCount).join(' ');
    const titlePart = words.slice(wordCount).join(' ');

    // Both parts should start with capitals
    if (!/^[A-ZÀ-Ý]/.test(artistPart) || !/^[A-ZÀ-Ý]/.test(titlePart)) continue;

    // Artist shouldn't be too long (max ~30 chars for 1-3 words)
    if (artistPart.length > 30) continue;

    // Title should be at least 2 words or 5 chars
    if (titlePart.length < 5) continue;

    // Avoid splitting if the "artist" part contains lowercase-only words
    // (would indicate it's part of a title, not an artist name)
    const artistWords = artistPart.split(' ');
    const hasLowercaseWord = artistWords.some((w) => w.length > 2 && /^[a-zà-ÿ]/.test(w));
    if (hasLowercaseWord) continue;

    return { artist: artistPart, title: titlePart, words: wordCount };
  }

  return null;
}

// ─── identifyTrack() — the main identification function ───────────────

export type IdentificationConfidence = 'HIGH' | 'MEDIUM' | 'LOW';
export type IdentificationSource =
  | 'metadata'
  | 'separator'
  | 'artist_database'
  | 'word_boundary';

export interface TrackInfo {
  artist: string;
  title: string;
  version: string;
  artistRaw: string;
  titleRaw: string;
  confidence: IdentificationConfidence;
  source: IdentificationSource;
}

/**
 * Identify a track from a raw song string using multiple strategies:
 *
 * 1. Normalize the raw string (HTML entities, Unicode, junk removal)
 * 2. Extract version info (Remastered, Remix, Live, etc.) into a separate field
 * 3. Try separator-based splitting (hyphen, dash, underscore, colon)
 * 4. Try artist database matching (known artist at start of string)
 * 5. Try word-boundary heuristic (capitalization-based split)
 * 6. Fall back to treating the whole string as the title
 *
 * The result includes confidence and source for diagnostic purposes.
 */
export function identifyTrack(raw: string): TrackInfo {
  const normalized = normalizeSongTitle(raw);
  if (!normalized) {
    return {
      artist: '', title: '', version: '',
      artistRaw: '', titleRaw: '',
      confidence: 'LOW', source: 'metadata',
    };
  }

  // Step 1: Extract version before splitting
  const { cleanText, version } = extractVersion(normalized);

  // Step 2: Try separator-based split (highest confidence)
  const sepResult = splitBySeparators(cleanText);
  if (sepResult) {
    const artist = normalizeSongTitle(sepResult.artist);
    const title = stripArtistPrefix(normalizeSongTitle(sepResult.title), artist);
    console.log('[IDENTIFICAÇÃO]', {
      RAW: raw,
      ARTIST: artist,
      TITLE: title,
      VERSION: version,
      SOURCE: 'separator',
      CONFIDENCE: 'HIGH',
    });
    return {
      artist,
      title,
      version,
      artistRaw: sepResult.artist,
      titleRaw: sepResult.title,
      confidence: 'HIGH',
      source: 'separator',
    };
  }

  // Step 3: Try artist database match (high confidence)
  const dbResult = splitByArtistDatabase(cleanText);
  if (dbResult) {
    const artist = normalizeSongTitle(dbResult.artist);
    const title = normalizeSongTitle(dbResult.title);
    console.log('[IDENTIFICAÇÃO]', {
      RAW: raw,
      ARTIST: artist,
      TITLE: title,
      VERSION: version,
      SOURCE: 'artist_database',
      CONFIDENCE: 'HIGH',
    });
    return {
      artist,
      title,
      version,
      artistRaw: dbResult.artist,
      titleRaw: dbResult.title,
      confidence: 'HIGH',
      source: 'artist_database',
    };
  }

  // Step 4: Try word-boundary heuristic (low confidence)
  const wbResult = splitByWordBoundary(cleanText);
  if (wbResult) {
    const artist = normalizeSongTitle(wbResult.artist);
    const title = normalizeSongTitle(wbResult.title);
    console.log('[IDENTIFICAÇÃO]', {
      RAW: raw,
      ARTIST: artist,
      TITLE: title,
      VERSION: version,
      SOURCE: 'word_boundary',
      CONFIDENCE: 'LOW',
    });
    return {
      artist,
      title,
      version,
      artistRaw: wbResult.artist,
      titleRaw: wbResult.title,
      confidence: 'LOW',
      source: 'word_boundary',
    };
  }

  // Step 5: No split possible — treat the whole string as the title
  const title = normalizeSongTitle(cleanText);
  console.log('[IDENTIFICAÇÃO]', {
    RAW: raw,
    ARTIST: '(none)',
    TITLE: title,
    VERSION: version,
    SOURCE: 'metadata',
    CONFIDENCE: 'LOW',
  });
  return {
    artist: '',
    title,
    version,
    artistRaw: '',
    titleRaw: cleanText,
    confidence: 'LOW',
    source: 'metadata',
  };
}

/**
 * Backwards-compatible wrapper: returns { artist, title } only.
 * All existing components import this and get the improved identification
 * automatically.
 */
export function parseSong(raw: string): { artist: string; title: string } {
  const track = identifyTrack(raw);
  return { artist: track.artist, title: track.title };
}
