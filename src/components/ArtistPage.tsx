import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Disc3, ArrowLeft, Radio } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { useSeo, BASE_URL } from '@/hooks/useSeo';
import { RADIO } from '@/data/site';
import { trackUrl } from '@/utils/slug';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
// Sem configuracao do Supabase a pagina nunca pode apagar: o cliente
// so nasce com URL+chave; sem elas, as paginas de artista/musica
// mostram o estado vazio e o resto do site segue no ar.
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

interface ArtistData {
  id: string;
  name: string;
  slug: string;
  cover_url: string | null;
  play_count: number;
  first_seen_at: string;
}

interface TrackSummary {
  slug: string;
  title_display: string;
  play_count: number;
  last_played_at: string;
}

export default function ArtistPage({ artistSlug }: { artistSlug: string }) {
  const [artist, setArtist] = useState<ArtistData | null>(null);
  const [tracks, setTracks] = useState<TrackSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (!supabase) { setLoading(false); return; }
      const { data: artistData, error: artistErr } = await supabase
        .from('artists')
        .select('id, name, slug, cover_url, play_count, first_seen_at')
        .eq('slug', artistSlug)
        .maybeSingle();

      if (artistErr || !artistData) {
        setArtist(null);
        setLoading(false);
        return;
      }

      setArtist(artistData as ArtistData);

      const { data: trackData } = await supabase
        .from('tracks')
        .select('slug, title_display, play_count, last_played_at')
        .eq('artist_id', (artistData as ArtistData).id)
        .order('play_count', { ascending: false })
        .limit(50);

      setTracks((trackData || []) as TrackSummary[]);
      setLoading(false);
    })();
  }, [artistSlug]);

  const artistName = artist?.name || '';
  const canonicalUrl = `${BASE_URL}/artista/${artistSlug}`;

  useSeo({
    title: `${artistName} | ${RADIO.name}`,
    description: `${artistName} na ${RADIO.name}. Músicas identificadas pela rádio. ${RADIO.genres}.`,
    image: artist?.cover_url || undefined,
    url: canonicalUrl,
    type: 'profile',
    jsonLd: artist ? {
      '@context': 'https://schema.org',
      '@type': 'MusicGroup',
      name: artistName,
      url: canonicalUrl,
      ...(artist.cover_url ? { image: artist.cover_url } : {}),
    } : undefined,
  });

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <div className="animate-spin h-12 w-12 rounded-full border-2 border-rock-red border-t-transparent" />
      </div>
    );
  }

  if (!artist) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
        <Disc3 className="h-12 w-12 text-white/20" />
        <p className="font-condensed text-lg text-white/50">Artista não encontrado.</p>
        <Link to="/" className="btn-rock-ghost text-sm">
          <ArrowLeft className="h-4 w-4" /> Voltar ao início
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-svh py-20">
      <div className="container-rock max-w-2xl">
        <Link to="/" className="mb-8 inline-flex items-center gap-2 font-condensed text-sm uppercase tracking-wider text-white/50 transition hover:text-rock-red-bright">
          <ArrowLeft className="h-4 w-4" /> Voltar
        </Link>

        <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite shadow-metal p-8 sm:p-10">
          {/* Cover */}
          {artist.cover_url && (
            <div className="mb-6 mx-auto max-w-xs overflow-hidden rounded-2xl border-2 border-rock-metal bg-rock-black shadow-glow">
              <img src={artist.cover_url} alt={artistName} className="w-full" />
            </div>
          )}

          {/* Artist info */}
          <div className="text-center">
            <p className="section-eyebrow">Artista</p>
            <h1 className="mt-2 font-display text-4xl tracking-wide text-white sm:text-5xl">
              {artistName}
            </h1>
            <p className="mt-3 font-condensed text-base text-white/50">
              Músicas identificadas pela {RADIO.name}
            </p>
          </div>

          {/* SEO text */}
          <div className="mt-6 font-condensed text-base leading-relaxed text-white/60">
            <p>
              <strong className="text-white">{artistName}</strong> é um dos artistas tocados na programação da {RADIO.name}.
              Confira as músicas identificadas automaticamente pela rádio.
            </p>
          </div>

          {/* Track list */}
          <div className="mt-8 space-y-2">
            <h2 className="font-display text-2xl tracking-wide text-white">Músicas</h2>
            {tracks.length === 0 ? (
              <p className="font-condensed text-white/40">Nenhuma música registrada ainda.</p>
            ) : (
              tracks.map((t) => (
                <Link
                  key={t.slug}
                  to={trackUrl(artistName, t.title_display)}
                  className="flex items-center gap-3 rounded-xl border border-white/10 bg-rock-graphite/80 px-4 py-3 transition hover:border-rock-red/40 hover:bg-rock-steel"
                >
                  <Disc3 className="h-4 w-4 shrink-0 text-rock-red/60" />
                  <span className="flex-1 truncate font-condensed text-base text-white">
                    {t.title_display}
                  </span>
                  <span className="font-condensed text-xs text-white/40">
                    {t.play_count}x
                  </span>
                </Link>
              ))
            )}
          </div>

          {/* Action */}
          <div className="mt-8 flex justify-center">
            <Link to="/#radio" className="btn-rock-primary">
              <Radio className="h-5 w-5" /> Ouvir a Rádio
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
