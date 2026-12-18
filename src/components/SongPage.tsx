import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Music, Radio, Disc3, ArrowLeft } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { useSeo, BASE_URL } from '@/hooks/useSeo';
import { RADIO } from '@/data/site';
import { artistUrl } from '@/utils/slug';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
// Sem configuracao do Supabase a pagina nunca pode apagar: o cliente
// so nasce com URL+chave; sem elas, as paginas de artista/musica
// mostram o estado vazio e o resto do site segue no ar.
const supabase = SUPABASE_URL && SUPABASE_ANON_KEY ? createClient(SUPABASE_URL, SUPABASE_ANON_KEY) : null;

interface TrackData {
  id: string;
  artist_display: string;
  title_display: string;
  version: string | null;
  slug: string;
  cover_url: string | null;
  play_count: number;
  first_played_at: string;
  last_played_at: string;
  artist_id: string;
  artists: { slug: string; name: string };
}

export default function SongPage({ artistSlug, trackSlug }: { artistSlug: string; trackSlug: string }) {
  const [track, setTrack] = useState<TrackData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      setLoading(true);
      if (!supabase) { setLoading(false); return; }
      const { data, error } = await supabase
        .from('tracks')
        .select('id, artist_display, title_display, version, slug, cover_url, play_count, first_played_at, last_played_at, artist_id, artists(slug, name)')
        .eq('slug', trackSlug)
        .maybeSingle();

      const rawArtists = (
        data as unknown as {
          artists?: { slug: string; name: string } | Array<{ slug: string; name: string }>;
        } | null
      )?.artists;
      const artistRelation = Array.isArray(rawArtists) ? rawArtists[0] : rawArtists;

      if (error || !data || !artistRelation || artistRelation.slug !== artistSlug) {
        setTrack(null);
      } else {
        setTrack({ ...data, artists: artistRelation } as unknown as TrackData);
      }
      setLoading(false);
    })();
  }, [artistSlug, trackSlug]);

  const artistName = track?.artist_display || '';
  const titleName = track?.title_display || '';
  const cover = track?.cover_url || '';
  const canonicalUrl = `${BASE_URL}/musica/${artistSlug}/${trackSlug}`;

  useSeo({
    title: `${artistName} - ${titleName} | ${RADIO.name}`,
    description: `Ouça ${titleName}, do ${artistName}, na ${RADIO.name}. ${RADIO.genres}.`,
    image: cover || undefined,
    url: canonicalUrl,
    type: 'music.song',
    jsonLd: track ? {
      '@context': 'https://schema.org',
      '@type': 'MusicRecording',
      name: titleName,
      byArtist: {
        '@type': 'MusicGroup',
        name: artistName,
      },
      url: canonicalUrl,
      ...(cover ? { image: cover } : {}),
      isAccessibleForFree: true,
      publisher: {
        '@type': 'Organization',
        name: RADIO.name,
        url: BASE_URL,
      },
    } : undefined,
  });

  if (loading) {
    return (
      <div className="flex min-h-svh items-center justify-center">
        <div className="animate-spin h-12 w-12 rounded-full border-2 border-rock-red border-t-transparent" />
      </div>
    );
  }

  if (!track) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-4 text-center">
        <Music className="h-12 w-12 text-white/20" />
        <p className="font-condensed text-lg text-white/50">Música não encontrada.</p>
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
          {cover && (
            <div className="mb-6 overflow-hidden rounded-2xl border-2 border-rock-metal bg-rock-black shadow-glow mx-auto max-w-xs">
              <img src={cover} alt={`${artistName} - ${titleName}`} className="w-full" />
            </div>
          )}

          {/* Song info */}
          <div className="text-center">
            <p className="section-eyebrow">Música</p>
            <h1 className="mt-2 font-display text-4xl tracking-wide text-white sm:text-5xl">
              {titleName}
            </h1>
            <Link
              to={artistUrl(artistName)}
              className="mt-3 inline-block font-condensed text-2xl text-rock-gold transition hover:text-rock-red-bright sm:text-3xl"
            >
              {artistName}
            </Link>
            {track.version && (
              <p className="mt-1 font-condensed text-sm uppercase tracking-wider text-white/40">
                {track.version}
              </p>
            )}
          </div>

          {/* SEO text */}
          <div className="mt-8 space-y-4 font-condensed text-base leading-relaxed text-white/60">
            <p>
              Ouça <strong className="text-white">{titleName}</strong>, de{' '}
              <strong className="text-white">{artistName}</strong>, na {RADIO.name}.
            </p>
            <p>
              A {RADIO.name} apresenta uma programação voltada ao {RADIO.genres}.
              Ouça ao vivo e descubra grandes músicas do rock.
            </p>
          </div>

          {/* Stats */}
          <div className="mt-8 grid grid-cols-2 gap-4">
            <div className="rounded-xl border border-white/10 bg-rock-black/40 px-4 py-3 text-center">
              <p className="font-display text-2xl text-rock-red-bright">{track.play_count}</p>
              <p className="font-condensed text-xs uppercase tracking-wider text-white/40">Reproduções</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-rock-black/40 px-4 py-3 text-center">
              <p className="font-display text-lg text-rock-gold">
                {new Date(track.first_played_at).toLocaleDateString('pt-BR')}
              </p>
              <p className="font-condensed text-xs uppercase tracking-wider text-white/40">Primeira execução</p>
            </div>
          </div>

          {/* Actions */}
          <div className="mt-8 flex flex-col items-center gap-4">
            <Link to="/#radio" className="btn-rock-primary">
              <Radio className="h-5 w-5" /> Ouvir a Rádio
            </Link>
            <Link
              to={artistUrl(artistName)}
              className="flex items-center gap-2 font-condensed text-sm uppercase tracking-wider text-white/50 transition hover:text-rock-red-bright"
            >
              <Disc3 className="h-4 w-4" /> Ver mais músicas de {artistName}
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
