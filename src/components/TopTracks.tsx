import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Disc3, RefreshCw, Trophy } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

interface TopTrack {
  slug: string;
  title_display: string;
  artist_display: string;
  cover_url: string | null;
  play_count: number;
  artistSlug: string;
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export default function TopTracks() {
  const [tracks, setTracks] = useState<TopTrack[]>([]);
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);

  const load = useCallback(async () => {
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      setUnavailable(true);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
      const { data, error } = await supabase
        .from('tracks')
        .select('slug, title_display, artist_display, cover_url, play_count, artists(slug)')
        .order('play_count', { ascending: false })
        .limit(10);
      if (error || !data) {
        setUnavailable(true);
        setTracks([]);
      } else {
        setUnavailable(false);
        setTracks(
          (data as Array<Record<string, unknown>>).map((row) => {
            const artists = row.artists as { slug?: string } | Array<{ slug?: string }> | null;
            const artistSlug = Array.isArray(artists) ? artists[0]?.slug || '' : artists?.slug || '';
            return {
              slug: String(row.slug || ''),
              title_display: String(row.title_display || ''),
              artist_display: String(row.artist_display || ''),
              cover_url: (row.cover_url as string | null) || null,
              play_count: Number(row.play_count || 0),
              artistSlug,
            };
          }),
        );
      }
    } catch {
      setUnavailable(true);
      setTracks([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <section id="mais-tocadas" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Ranking da casa</p>
          <h2 className="section-title mt-2">MAIS TOCADAS</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            As faixas que mais giraram na Rádio Tatuapé FM, contadas
            automaticamente a cada música que toca.
          </p>
          <button
            onClick={load}
            className="mt-4 inline-flex items-center gap-2 font-condensed text-sm uppercase tracking-wider text-white/50 transition hover:text-rock-red-bright"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Atualizar ranking
          </button>
        </div>

        <div className="mx-auto mt-12 max-w-2xl space-y-4">
          {loading ? (
            <>
              <p className="text-center font-condensed text-lg text-white/40">
                Carregando o ranking...
              </p>
              {/* Esqueletos com a mesma altura das linhas reais: a página não pula quando o ranking chega */}
              {Array.from({ length: 10 }).map((_, i) => (
                <div key={i} aria-hidden="true" className="flex items-center gap-4 rounded-2xl border border-white/5 bg-rock-black/30 p-4">
                  <span className="w-10 shrink-0 text-center font-display text-4xl leading-none text-white/10">{i + 1}</span>
                  <div className="h-12 w-12 shrink-0 rounded-lg bg-white/5" />
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="h-4 w-2/3 rounded bg-white/5" />
                    <div className="h-3.5 w-1/3 rounded bg-white/5" />
                  </div>
                </div>
              ))}
            </>
          ) : unavailable || tracks.length === 0 ? (
            <p className="text-center font-condensed text-lg text-white/40">
              Ranking em formação — volte em breve para ver as campeãs da casa.
            </p>
          ) : (
            tracks.map((track, i) => {
              const inner = (
                <>
                  <span
                    className={`w-10 shrink-0 text-center font-display text-4xl leading-none tracking-wide ${
                      i === 0
                        ? 'text-rock-gold [text-shadow:0_0_20px_rgba(201,162,39,0.6)]'
                        : 'text-rock-red-bright [text-shadow:0_0_18px_rgba(225,6,0,0.55)]'
                    }`}
                  >
                    {i === 0 ? <Trophy className="mx-auto h-8 w-8" /> : i + 1}
                  </span>
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-rock-metal bg-rock-black">
                    {track.cover_url ? (
                      <img
                        src={track.cover_url}
                        alt={track.artist_display}
                        className="h-full w-full object-cover"
                        loading="lazy"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Disc3 className="h-5 w-5 text-white/20" />
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-condensed text-base text-white">
                      {track.title_display}
                    </p>
                    <p className="truncate text-sm text-white/50">{track.artist_display}</p>
                  </div>
                  <span className="shrink-0 font-condensed text-sm text-rock-gold">
                    {track.play_count}x
                  </span>
                </>
              );
              const className =
                'flex items-center gap-4 rounded-xl border border-white/10 bg-rock-graphite/80 px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-rock-red/50 hover:shadow-glow';
              return track.artistSlug && track.slug ? (
                <Link key={`${track.slug}-${i}`} to={`/musica/${track.artistSlug}/${track.slug}`} className={className}>
                  {inner}
                </Link>
              ) : (
                <div key={`${track.slug}-${i}`} className={className}>
                  {inner}
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
