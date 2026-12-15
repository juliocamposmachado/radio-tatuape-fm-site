import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, useLocation, useParams } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { SyncClockProvider } from '@/context/SyncClockContext';
import { useTrackRegistration } from '@/hooks/useTrackRegistration';
import { useSeo, BASE_URL } from '@/hooks/useSeo';
import { RADIO } from '@/data/site';
import Header from '@/components/Header';
import SideRail from '@/components/SideRail';
import Hero from '@/components/Hero';
import RadioPlayer from '@/components/RadioPlayer';
import NowPlaying from '@/components/NowPlaying';
import RequestSong from '@/components/RequestSong';
import Jukebox from '@/components/Jukebox';
import TopTracks from '@/components/TopTracks';
import YouTubePlayer from '@/components/YouTubePlayer';
import LyricsPlayer from '@/components/LyricsPlayer';
import History from '@/components/History';
import Genres from '@/components/Genres';
import About from '@/components/About';
import Schedule from '@/components/Schedule';
import ListenOnline from '@/components/ListenOnline'; import LivePage from '@/components/LivePage';
import Location from '@/components/Location';
import SocialLinks from '@/components/SocialLinks';
import Footer from '@/components/Footer';
import MiniPlayer from '@/components/MiniPlayer';
import PlayerModal from '@/components/PlayerModal';
import SongPage from '@/components/SongPage';
import ArtistPage from '@/components/ArtistPage'; import { ListenStrip, NewsSection, PromoSection, TeamSection, GallerySection } from '@/components/EditorialSections';

function HomePage() {
  const [modalOpen, setModalOpen] = useState(false);
  useTrackRegistration();

  useSeo({
    title: `${RADIO.name} — Classic Rock, Hard Rock e Heavy Metal`,
    description: `${RADIO.name}. ${RADIO.slogan} ${RADIO.genres}. Ouça ao vivo.`,
    url: BASE_URL,
    jsonLd: {
      '@context': 'https://schema.org',
      '@type': 'RadioStation',
      name: RADIO.name,
      url: BASE_URL,
      description: `${RADIO.slogan} ${RADIO.genres}`,
      areaServed: 'Brasil',
      broadcastFrequency: 'FM',
    },
  });

  const { play } = usePlayer();

  function openPlayer() {
    play();
    setModalOpen(true);
    document.querySelector('#radio')?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <div className="min-h-screen">
      <Header onListenLive={openPlayer} />

      <main>
        <Hero onListenLive={openPlayer} />

        {/* Featured player section */}
        <section id="radio" className="py-20 sm:py-28">
          <div className="container-rock">
            <div className="mx-auto max-w-2xl">
              <div className="mb-8 text-center">
                <p className="section-eyebrow">Player principal</p>
                <h2 className="section-title mt-2">OUÇA AGORA</h2>
              </div>
              <RadioPlayer />
            </div>
          </div>
        </section>

        <NowPlaying />

        <ListenStrip />        <Jukebox />        <NewsSection />        <RequestSong />        <PromoSection />

        <Genres />

        {/* YouTube auto-player + Lyrics section */}
        <section id="player-youtube" className="py-20 sm:py-28">
          <div className="container-rock">
            <div className="mb-8 text-center">
              <p className="section-eyebrow">Sincronização automática</p>
              <h2 className="section-title mt-2">PLAYER YOUTUBE</h2>
              <p className="mt-3 font-condensed text-base text-white/50">
                A música que toca na rádio, reproduzida automaticamente no YouTube.
              </p>
            </div>
            <div className="mx-auto max-w-md space-y-6">
              <YouTubePlayer />
              <LyricsPlayer />
            </div>
          </div>
        </section>
        <About />        <TeamSection />
        <Schedule />
        <History />
        <TopTracks />
        <ListenOnline onListenLive={openPlayer} /> <GallerySection />
        <Location />
        <SocialLinks />
      </main>

      <Footer />

      {/* Pedidos rápidos no WhatsApp */}
      <a
        href="#pedidos"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
        }}
        aria-label="Pedir música no WhatsApp"
        className="fixed bottom-24 right-6 z-40 flex items-center gap-2 rounded-full bg-rock-red px-5 py-3 font-condensed text-sm font-semibold uppercase tracking-wider text-white shadow-glow-lg transition hover:scale-105 active:scale-95"
      >
        <MessageCircle className="h-5 w-5" />
        Pedir música
      </a>

      {/* Persistent mini player */}
      <MiniPlayer onExpand={() => setModalOpen(true)} />

      {/* Full player modal (opened from mini-player / header) */}
      <PlayerModal open={modalOpen} onClose={() => setModalOpen(false)} />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <PlayerProvider>
        <SyncClockProvider>
          <ScrollToTop />
          <SideRail />
          <div className="lg:pl-[72px]">
          <Routes>
            <Route path="/" element={<HomePage />} />
            <Route path="/musica/:artistSlug/:trackSlug" element={<SongPageWrapper />} />
            <Route path="/artista/:artistSlug" element={<ArtistPageWrapper />} />
            <Route path="/aovivo" element={<LivePage />} />            <Route path="*" element={<HomePage />} />
          </Routes>
          </div>
        </SyncClockProvider>
      </PlayerProvider>
    </BrowserRouter>
  );
}

function SongPageWrapper() {
  const { artistSlug, trackSlug } = useParams();
  return <SongPage artistSlug={artistSlug || ''} trackSlug={trackSlug || ''} />;
}

function ArtistPageWrapper() {
  const { artistSlug } = useParams();
  return <ArtistPage artistSlug={artistSlug || ''} />;
}

