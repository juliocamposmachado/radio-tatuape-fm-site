import { useState, useEffect } from 'react';
import React from 'react';
import { BrowserRouter, Routes, Route, useLocation, useParams } from 'react-router-dom';
import { PlayerProvider, usePlayer } from '@/context/PlayerContext';
import { SyncClockProvider } from '@/context/SyncClockContext';
import { useTrackRegistration } from '@/hooks/useTrackRegistration';
import { useParallaxSuave } from '@/hooks/useParallaxSuave';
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
import MuseInvite from '@/components/MuseInvite';
import Footer from '@/components/Footer';
import MiniPlayer from '@/components/MiniPlayer';
// Chat do Musinho sob demanda total (calibração 18:37): chunk separado,
// montado só depois do áudio/clipe — nunca bloqueia o play.
const MusinhoChat = React.lazy(() => import('@/components/MusinhoChat'));
const PerguntasMusinho = React.lazy(() => import('@/components/PerguntasMusinho'));
const SomDaRadio = React.lazy(() => import('@/components/SomDaRadio'));
// Equalização Ativa: cartão de calibração 100% sob demanda (Julio:
// não pesar a aba; módulo só carrega quando há ambiente novo/medição).
const RoomCalibrationCard = React.lazy(() => import('@/components/RoomCalibrationCard'));
// Painel de emissão: chunk só carrega quando o ouvinte abre o painel
// (Julio: não pesar a aba; desenho só com painel aberto + aba visível).
const EmissionPanel = React.lazy(() => import('@/components/EmissionPanel'));
// Roadmap / Nossa história (pedido do Julio, 2026-12-22): chunk sob
// demanda total — só carrega quando o ouvinte toca no botão discreto
// no canto da barra do player. Zero peso para quem não abre.
const Roadmap = React.lazy(() => import('@/components/Roadmap'));
// Sessão Videoclipe (pedido do Julio, 2026-12-22): chunk sob demanda
// total — só carrega quando o ouvinte toca no botão de clipes na
// barra do player. Zero peso para quem não abre.
const SessaoClipe = React.lazy(() => import('@/components/SessaoClipe'));
// Playlists do YouTube (Julio, 2026-12-23: só as 6 de rock): chunk
// separado abaixo da primeira tela; capas com loading preguiçoso.
const PlaylistsYouTube = React.lazy(() => import('@/components/PlaylistsYouTube'));
// Musinho Lab (Julio, 2026-12-23): página separada do cérebro novo em
// teste (maestro + motores + verbetes). Chunk sob demanda: só carrega
// quem entra em /musinho-lab; a vitrine não pesa nada a mais.
const MusinhoLabPage = React.lazy(() => import('@/components/MusinhoLabPage'));

// Gate genérico de seção lazy (correção 2026-12-22, relato do Julio:
// "achei o botão, mas não tem conteúdo"). Causa: a rolagem disparava
// 350 ms após o toque, antes do chunk montar no celular — a seção
// nascia no fim da página, fora da tela, e parecia vazia. Agora:
// placeholder visível imediato com o mesmo id, e rolagem repetida
// até a seção real existir (máx. ~4 s, só após o toque do ouvinte).
function SecaoLazyGate({ evento, id, titulo, children }: { evento: string; id: string; titulo: string; children: React.ReactNode }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener(evento, abrir);
    return () => window.removeEventListener(evento, abrir);
  }, [evento]);
  useEffect(() => {
    if (!aberto) return;
    let tentativas = 0;
    const rolar = () => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      tentativas += 1;
      if (tentativas < 10) timer = window.setTimeout(rolar, 400);
    };
    let timer = window.setTimeout(rolar, 60);
    return () => window.clearTimeout(timer);
  }, [aberto, id]);
  if (!aberto) return null;
  return (
    <React.Suspense
      fallback={
        <section id={id} className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14" aria-live="polite">
          <p className="section-eyebrow">{titulo}</p>
          <p className="mt-3 text-white/70">Carregando…</p>
        </section>
      }
    >
      {children}
    </React.Suspense>
  );
}

function SessaoClipeGate() {
  return (
    <SecaoLazyGate evento="clipes:abrir" id="sessao-clipe" titulo="Sessão Videoclipe">
      <SessaoClipe />
    </SecaoLazyGate>
  );
}

function RoadmapGate() {
  return (
    <SecaoLazyGate evento="roadmap:abrir" id="roadmap" titulo="Roadmap">
      <Roadmap />
    </SecaoLazyGate>
  );
}

function EmissionPanelGate() {
  const { emissionOpen } = usePlayer();
  if (!emissionOpen) return null;
  return (
    <React.Suspense fallback={null}>
      <EmissionPanel />
    </React.Suspense>
  );
}
import PlayerModal from '@/components/PlayerModal';
import AudioSetup from '@/components/AudioSetup';
import SongPage from '@/components/SongPage';
import ArtistPage from '@/components/ArtistPage'; import { ListenStrip, NewsSection, PromoSection, TeamSection, GallerySection } from '@/components/EditorialSections';

function AnalyticsDeferred() {
  useEffect(() => {
    // Coleta só com consentimento; módulo sob demanda, após o idle.
    const iniciar = () => {
      import('@/lib/analytics').then((m) => m.iniciarAnalytics()).catch(() => undefined);
    };
    const id = window.setTimeout(iniciar, 4000);
    const aoConsentir = (e: Event) => {
      if ((e as CustomEvent).detail?.permitiu) iniciar();
    };
    window.addEventListener('tatuape:consentimento', aoConsentir);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('tatuape:consentimento', aoConsentir);
    };
  }, []);
  return null;
}

function ChatDeferred() {
  const [pronto, setPronto] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setPronto(true), 2500);
    // Clique na barra lateral/menu antes do idle: monta já e reabre.
    const abrirJa = () => {
      setPronto(true);
      window.setTimeout(
        () => window.dispatchEvent(new CustomEvent('musinho:abrir-chat')),
        700,
      );
    };
    window.addEventListener('musinho:abrir-chat', abrirJa);
    return () => {
      window.clearTimeout(id);
      window.removeEventListener('musinho:abrir-chat', abrirJa);
    };
  }, []);
  if (!pronto) return null;
  return (
    <React.Suspense fallback={null}>
      <MusinhoChat />
    </React.Suspense>
  );
}

function HomePage({ heroRecolhido }: { heroRecolhido: boolean }) {
  const [modalOpen, setModalOpen] = useState(false);
  useTrackRegistration();
  useParallaxSuave();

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
    <div className="min-h-svh">
      <Header onListenLive={openPlayer} />

      <main>
        <Hero onListenLive={openPlayer} recolhido={heroRecolhido} />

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

        <React.Suspense
          fallback={
            <section id="playlists-youtube" className="py-20 sm:py-28" aria-live="polite">
              <div className="container-rock text-center">
                <p className="section-eyebrow">Laboratório de Ouvintes</p>
                <p className="mt-3 text-white/70">Carregando playlists…</p>
              </div>
            </section>
          }
        >
          <PlaylistsYouTube />
        </React.Suspense>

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
        <React.Suspense fallback={null}>
          <SomDaRadio />
        </React.Suspense>
        <React.Suspense fallback={null}>
          <PerguntasMusinho />
        </React.Suspense>
        <Schedule />
        <History />
        <TopTracks />
        <ListenOnline onListenLive={openPlayer} /> <GallerySection />
        <Location />
        <SocialLinks />
        <MuseInvite />
        <SessaoClipeGate />
        <RoadmapGate />
      </main>

      <Footer />

      {/* Persistent mini player */}
      <MiniPlayer onExpand={() => setModalOpen(true)} />

      {/* Chat do DJ Musinho (estilo WhatsApp) — montado após o idle,
          com o áudio já tocando; chunk separado via React.lazy. */}
      <ChatDeferred />
      <AnalyticsDeferred />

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
  const [heroRecolhido, setHeroRecolhido] = useState(false);
  return (
    <BrowserRouter basename={import.meta.env.BASE_URL.replace(/\/$/, '')}>
      <PlayerProvider>
        <SyncClockProvider>
          <ScrollToTop />
          <SideRail heroRecolhido={heroRecolhido} onToggleHero={() => setHeroRecolhido((v) => !v)} />
          <div className="lg:pl-[72px]">
          <Routes>
            <Route path="/" element={<HomePage heroRecolhido={heroRecolhido} />} />
            <Route path="/musica/:artistSlug/:trackSlug" element={<SongPageWrapper />} />
            <Route path="/artista/:artistSlug" element={<ArtistPageWrapper />} />
            <Route path="/aovivo" element={<LivePage />} />
            <Route
              path="/musinho-lab"
              element={
                <React.Suspense fallback={null}>
                  <MusinhoLabPage />
                </React.Suspense>
              }
            />
            <Route path="*" element={<HomePage heroRecolhido={heroRecolhido} />} />
          </Routes>
          </div>
          {/* Configuração de som: boas-vindas na primeira visita +
              reconfiguração pelo botão "Ajustar som" (overlay,
              nunca empurra a barra fixa do player). */}
          <AudioSetup />
          <React.Suspense fallback={null}>
            <RoomCalibrationCard />
          </React.Suspense>
          <EmissionPanelGate />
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

