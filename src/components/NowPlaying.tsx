import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, MessageCircle, Music2, Radio, Share2, Users, Gauge, Disc3 } from 'lucide-react';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { usePlayer } from '@/context/PlayerContext';
import { RADIO, whatsappLink } from '@/data/site';
import { trackUrl } from '@/utils/slug';
import Equalizer from './Equalizer';

const LIKES_KEY = 'tatuape-fm-likes';

function loadLikes(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(LIKES_KEY) || '{}') as Record<string, boolean>;
  } catch {
    return {};
  }
}

export default function NowPlaying() {
  const { metadata, loading, nowPlaying } = useRadioStatus();
  const { status } = usePlayer();
  const isPlaying = status === 'playing';

  // A primeira do historico pode ser a faixa atual (historico local recem-semeado).
  const previousRaw = (metadata.history || []).find((h) => h && h !== metadata.currentSong) || '';
  const previous = parseSong(previousRaw);
  const hasCurrent = Boolean(nowPlaying.artist || nowPlaying.title);
  const hasPrevious = Boolean(previous.artist || previous.title);

  const [likes, setLikes] = useState<Record<string, boolean>>(() => loadLikes());
  const [shared, setShared] = useState(false);
  const likeKey = `${nowPlaying.artist}::${nowPlaying.title}`;
  const liked = Boolean(likes[likeKey]);

  useEffect(() => {
    setShared(false);
  }, [nowPlaying.trackId]);

  function toggleLike() {
    setLikes((prev) => {
      const next = { ...prev, [likeKey]: !prev[likeKey] };
      try {
        localStorage.setItem(LIKES_KEY, JSON.stringify(next));
      } catch {
        /* armazenamento indisponível: o coração segue só nesta visita */
      }
      return next;
    });
  }

  async function shareCurrent() {
    const text = `Estou ouvindo ${nowPlaying.artist} — ${nowPlaying.title} na Rádio Tatuapé FM 🎸 O rock não morreu, ele mora aqui!`;
    const url = 'https://juliocamposmachado.github.io/radio-tatuape-fm-site/';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rádio Tatuapé FM', text, url });
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`);
      }
      setShared(true);
    } catch {
      /* compartilhamento cancelado pelo ouvinte */
    }
  }

  function requestAgain() {
    const text = `Olá, DJ Muse! Quero ouvir de novo: ${nowPlaying.artist} — ${nowPlaying.title} (pedido pelo site)`;
    window.open(whatsappLink(text), '_blank', 'noopener,noreferrer');
  }

  // Show fallback cover when confidence is too low or no cover resolved
  const showCover = nowPlaying.cover && nowPlaying.confidence >= 60;
  const coverKey = nowPlaying.trackId || 'fallback'; // forces <img> remount per track

  return (
    <section id="tocando-agora" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Em tempo real</p>
          <h2 className="section-title mt-2">TOCANDO AGORA</h2>
        </div>

        <div className="mx-auto mt-12 max-w-3xl overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite shadow-metal">
          {/* Live badge bar */}
          <div className="flex items-center justify-center gap-2 border-b border-white/10 bg-rock-red/10 py-3">
            <span
              className={`h-2.5 w-2.5 rounded-full bg-rock-red ${isPlaying ? 'animate-pulse' : ''}`}
            />
            <span className="w-[132px] truncate text-center font-condensed text-sm font-semibold uppercase tracking-[0.3em] text-rock-red-bright">
              {metadata.online
                ? 'Ao Vivo'
                : loading && metadata.updatedAt === 0
                  ? 'Conectando…'
                  : 'Offline'}
            </span>
          </div>

          <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[auto_1fr]">
            {/* Album art */}
            <div className="flex flex-col items-center gap-4">
              <div className="relative h-40 w-40 overflow-hidden rounded-2xl border-2 border-rock-metal bg-rock-black shadow-glow sm:h-48 sm:w-48">
                {showCover ? (
                  <img
                    key={coverKey}
                    src={nowPlaying.cover!}
                    alt={`Capa de ${nowPlaying.artist || ''}`}
                    className="h-full w-full object-cover animate-fadeIn"
                    loading="eager"
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center gap-2 p-4 text-center">
                    <Disc3 className={`h-10 w-10 text-rock-red/60 ${isPlaying ? 'animate-spin-slow' : ''}`} />
                    <p className="font-display text-lg leading-tight tracking-wide text-white/70">
                      RÁDIO TATUAPÉ FM
                    </p>
                    <p className="font-condensed text-[0.65rem] uppercase tracking-wider text-white/40">
                      Classic Rock · Hard Rock · Heavy Metal
                    </p>
                  </div>
                )}
                {isPlaying && (
                  <div className="absolute bottom-2 right-2">
                    <Equalizer active={isPlaying} bars={4} className="h-6 rounded bg-rock-black/60 px-1.5 py-1" />
                  </div>
                )}
              </div>

              {/* Stats */}
              <div className="flex gap-4 text-center">
                <div className="flex flex-col items-center gap-1">
                  <Users className="h-4 w-4 text-rock-gold" />
                  <span className="font-condensed text-sm text-white/70">
                    {metadata.listeners || 0}
                  </span>
                </div>
                <div className="flex flex-col items-center gap-1">
                  <Gauge className="h-4 w-4 text-rock-gold" />
                  <span className="font-condensed text-sm text-white/70">
                    {metadata.bitrate || 0}kbps
                  </span>
                </div>
              </div>
            </div>

            {/* Song info */}
            <div className="flex flex-col justify-center">
              {/* Current song */}
              <div>
                <p className="flex items-center gap-2 font-condensed text-sm uppercase tracking-[0.25em] text-rock-red">
                  <Music2 className="h-4 w-4" />
                  Tocando Agora
                </p>
                {loading && !hasCurrent ? (
                  <p className="mt-2 min-h-[136px] font-condensed text-lg text-white/50 sm:min-h-[160px]">
                    Carregando informação...
                  </p>
                ) : hasCurrent ? (
                  <div key={nowPlaying.trackId} className="mt-2 min-h-[136px] animate-fadeUp sm:min-h-[160px]">
                    <p className="font-display text-2xl tracking-wide text-white sm:text-3xl">
                      {nowPlaying.artist || 'Artista desconhecido'}
                    </p>
                    <p className="font-condensed text-xl text-rock-gold sm:text-2xl">
                      {nowPlaying.title || metadata.currentSong}
                    </p>
                    {!showCover && nowPlaying.confidence < 60 && nowPlaying.confidence > 0 && (
                      <p className="mt-1 font-condensed text-xs text-white/30">
                        Capa não confirmada para esta faixa
                      </p>
                    )}
                  </div>
                ) : (
                  <p className="mt-2 min-h-[136px] font-condensed text-lg text-white/50 sm:min-h-[160px]">
                    {metadata.online
                      ? 'Informação da música indisponível'
                      : 'Transmissão offline'}
                  </p>
                )}
              </div>

              {/* Interações com a faixa atual */}
              {hasCurrent && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    onClick={toggleLike}
                    aria-pressed={liked}
                    className={`flex items-center gap-2 rounded-full px-4 py-2 font-condensed text-sm uppercase tracking-wider transition ${
                      liked
                        ? 'bg-rock-red text-white shadow-glow'
                        : 'border border-white/15 text-white/70 hover:border-rock-red/50 hover:text-white'
                    }`}
                  >
                    <Heart className="h-4 w-4" fill={liked ? 'currentColor' : 'none'} />
                    {liked ? 'Você curtiu' : 'Curti essa'}
                  </button>
                  <button
                    onClick={shareCurrent}
                    className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-condensed text-sm uppercase tracking-wider text-white/70 transition hover:border-rock-red/50 hover:text-white"
                  >
                    {shared ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                    {shared ? 'Compartilhado' : 'Compartilhar'}
                  </button>
                  <button
                    onClick={requestAgain}
                    className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-condensed text-sm uppercase tracking-wider text-white/70 transition hover:border-rock-red/50 hover:text-white"
                  >
                    <MessageCircle className="h-4 w-4" />
                    Pedir de novo
                  </button>
                  {nowPlaying.artist && nowPlaying.title && (
                    <Link
                      to={trackUrl(nowPlaying.artist, nowPlaying.title)}
                      className="flex items-center gap-2 rounded-full border border-white/15 px-4 py-2 font-condensed text-sm uppercase tracking-wider text-white/70 transition hover:border-rock-red/50 hover:text-white"
                    >
                      <Disc3 className="h-4 w-4" />
                      Página da música
                    </Link>
                  )}
                </div>
              )}

              {/* Divider */}
              <div className="my-6 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />

              {/* Previous song */}
              <div>
                <p className="flex items-center gap-2 font-condensed text-sm uppercase tracking-[0.25em] text-white/50">
                  <span className="text-base">⏮</span>
                  Tocada Anteriormente
                </p>
                {hasPrevious ? (
                  <div className="mt-2 animate-fadeUp">
                    <p className="font-condensed text-lg text-white/80 sm:text-xl">
                      {previous.artist || ''}
                    </p>
                    <p className="font-condensed text-base text-white/60 sm:text-lg">
                      {previous.title || previousRaw}
                    </p>
                  </div>
                ) : (
                  <p className="mt-2 font-condensed text-base text-white/40">
                    {metadata.online ? 'Nenhuma música anterior registrada' : '—'}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Offline notice */}
          {!metadata.online && !loading && (
            <div className="flex items-center justify-center gap-2 border-t border-white/10 bg-rock-red/5 px-6 py-4">
              <Radio className="h-4 w-4 text-rock-red" />
              <p className="font-condensed text-sm text-white/70">
                {RADIO.name} está offline no momento. Volte em breve.
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
