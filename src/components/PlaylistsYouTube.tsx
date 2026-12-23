// Playlists da Rádio no YouTube (Julio, 2026-12-23: só as 6 de rock,
// sem Sertanejo). Cards leves: imagem preguiçosa + link em nova aba.
// Sem iframe, sem autoplay — nunca briga com o áudio da rádio.
const BASE = import.meta.env.BASE_URL;

const PLAYLISTS = [
  {
    title: 'ROCK CLÁSSICO',
    desc: 'Queen, Journey, Led Zeppelin e as lendas do bloco das 14h.',
    count: 50,
    cover: 'playlists/rock-classico.jpg',
    href: 'https://www.youtube.com/playlist?list=PLfr6qsqqivVE',
  },
  {
    title: 'HARD ROCK & METAL',
    desc: "Van Halen, AC/DC, Guns N' Roses e o peso do bloco das 18h.",
    count: 50,
    cover: 'playlists/hard-rock-metal.jpg',
    href: 'https://www.youtube.com/playlist?list=PLO7oEaU3irxU',
  },
  {
    title: 'ROCK NACIONAL',
    desc: 'Legião Urbana, Titãs, Paralamas, Rita Lee e os gigantes nacionais.',
    count: 46,
    cover: 'playlists/rock-nacional.jpg',
    href: 'https://www.youtube.com/playlist?list=PLDfewwa3CT5k',
  },
  {
    title: 'ANOS 80 & NEW WAVE',
    desc: 'Pop rock, new wave e synthpop dos anos 80.',
    count: 50,
    cover: 'playlists/anos80-new-wave.jpg',
    href: 'https://www.youtube.com/playlist?list=PLfStjKQ4NDdY',
  },
  {
    title: 'NOITE DJ MUSE',
    desc: 'Gothic rock, post-punk, darkwave e alternativo da noite.',
    count: 50,
    cover: 'playlists/noite-dj-muse.jpg',
    href: 'https://www.youtube.com/playlist?list=PLL8UIPQCFNZA',
  },
  {
    title: 'BALADAS ROCK',
    desc: 'As românticas do rock para a madrugada.',
    count: 50,
    cover: 'playlists/baladas-rock.jpg',
    href: 'https://www.youtube.com/playlist?list=PLEuALwOUjFRM',
  },
];

export default function PlaylistsYouTube() {
  return (
    <section id="playlists-youtube" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Laboratório de Ouvintes</p>
          <h2 className="section-title mt-2">PLAYLISTS DA RÁDIO NO YOUTUBE</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            As listas por estilo da Rádio Tatuapé FM, criada por Julio Cesar
            Campos Machado. Escolha uma e continue ouvindo no canal
            @radiotatuapefm.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {PLAYLISTS.map((playlist) => (
            <a
              key={playlist.href}
              href={playlist.href}
              target="_blank"
              rel="noopener noreferrer"
              className="card-rock group block overflow-hidden focus:outline-none focus-visible:ring-2 focus-visible:ring-rock-gold"
              aria-label={`Abrir a playlist ${playlist.title} no YouTube`}
            >
              <img
                src={BASE + playlist.cover}
                alt={`Capa da playlist ${playlist.title} da Rádio Tatuapé FM`}
                width={640}
                height={360}
                loading="lazy"
                decoding="async"
                className="aspect-video w-full object-cover transition duration-300 group-hover:scale-[1.03]"
              />
              <div className="p-5">
                <h3 className="font-display text-2xl tracking-wide text-white">
                  {playlist.title}
                </h3>
                <p className="mt-2 text-sm text-white/60">{playlist.desc}</p>
                <p className="mt-4 font-condensed text-sm font-semibold tracking-wide text-rock-gold">
                  {playlist.count} vídeos · Abrir no YouTube ↗
                </p>
              </div>
            </a>
          ))}
        </div>

        <p className="mt-8 text-center">
          <a
            href="https://www.youtube.com/@radiotatuapefm/playlists"
            target="_blank"
            rel="noopener noreferrer"
            className="font-condensed text-base font-semibold tracking-wide text-rock-gold underline-offset-4 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-rock-gold"
          >
            Ver todas as playlists no canal @radiotatuapefm ↗
          </a>
        </p>
      </div>
    </section>
  );
}
