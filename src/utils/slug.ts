/**
 * Slug utility — converts artist names and song titles into URL-friendly slugs.
 *
 * "Black Sabbath" → "black-sabbath"
 * "Never Say Die" → "never-say-die"
 * "Listen to Your Heart (Remastered)" → "listen-to-your-heart"
 */

export function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')   // remove accents
    .replace(/[^a-zA-Z0-9\s-]/g, '')   // remove special chars
    .replace(/\s+/g, '-')               // spaces to hyphens
    .replace(/-+/g, '-')                // collapse duplicate hyphens
    .replace(/^-+|-+$/g, '')             // trim leading/trailing hyphens
    .toLowerCase()
    .trim();
}

export function artistSlug(artist: string): string {
  return slugify(artist);
}

export function trackSlug(title: string): string {
  // Remove version info in parentheses before slugifying
  const cleaned = title
    .replace(/\s*\([^)]*\)\s*/g, ' ')
    .replace(/\s*\[[^\]]*\]\s*/g, ' ')
    .trim();
  return slugify(cleaned || title);
}

export function trackUrl(artist: string, title: string): string {
  return `/musica/${artistSlug(artist)}/${trackSlug(title)}`;
}

export function artistUrl(artist: string): string {
  return `/artista/${artistSlug(artist)}`;
}
