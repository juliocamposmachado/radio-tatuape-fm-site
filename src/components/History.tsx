import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { History as HistoryIcon } from 'lucide-react';
import { useRadioStatus, parseSong, fetchAlbumArt } from '@/hooks/useRadioStatus';
import { normalizeSongTitle } from '@/utils/songTitle';
import { trackUrl, artistUrl } from '@/utils/slug';

interface HistoryItem {
  artist: string;
  title: string;
  display: string;
  art: string | null;
}

export default function History() {
  const { metadata } = useRadioStatus();
  const history = metadata.history || [];
  const [items, setItems] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (history.length === 0) {
      setItems([]);
      return;
    }
    let cancelled = false;
    const parsed = history.map((song) => {
      const info = parseSong(song);
      const display = normalizeSongTitle(song);
      return { ...info, display, art: null as string | null };
    });
    setItems(parsed);

    parsed.forEach((item, i) => {
      if (!item.artist && !item.title) return;
      fetchAlbumArt(item.artist, item.title).then((url) => {
        if (cancelled) return;
        setItems((prev) => {
          const next = [...prev];
          if (next[i]) next[i] = { ...next[i], art: url };
          return next;
        });
      });
    });

    return () => { cancelled = true; };
  }, [history]);

  return (
    <section id="historico" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Memória sonora</p>
          <h2 className="section-title mt-2">ÚLTIMAS MÚSICAS</h2>
        </div>

        <div className="mx-auto mt-12 max-w-2xl space-y-3">
          {items.length === 0 ? (
            <p className="text-center font-condensed text-lg text-white/40">
              Histórico de músicas indisponível no momento.
            </p>
          ) : (
            items.map((item, i) => (
              <div
                key={`${item.display}-${i}`}
                className="flex items-center gap-4 rounded-xl border border-white/10 bg-rock-graphite/80 px-5 py-3 transition hover:border-rock-red/40"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-rock-red/30 bg-rock-red/10 font-condensed text-sm font-bold text-rock-red-bright">
                  {i + 1}
                </span>
                {/* Album art thumbnail */}
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-rock-metal bg-rock-black">
                  {item.art ? (
                    <img src={item.art} alt={item.artist || ''} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center">
                      <HistoryIcon className="h-4 w-4 text-white/20" />
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {item.artist ? (
                    <>
                      <Link
                        to={artistUrl(item.artist)}
                        className="truncate font-condensed text-base text-white transition hover:text-rock-red-bright"
                      >
                        {item.artist}
                      </Link>
                      <Link
                        to={trackUrl(item.artist, item.title)}
                        className="truncate block text-sm text-white/50 transition hover:text-rock-red-bright"
                      >
                        {item.title}
                      </Link>
                    </>
                  ) : (
                    <p className="truncate font-condensed text-base text-white">
                      {item.display}
                    </p>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
