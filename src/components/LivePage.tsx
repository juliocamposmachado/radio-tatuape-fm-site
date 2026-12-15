import { useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MessageCircle, Share2 } from 'lucide-react';
import Header from './Header';
import Footer from './Footer';
import RadioPlayer from './RadioPlayer';
import NowPlaying from './NowPlaying';
import History from './History';
import { usePlayer } from '@/context/PlayerContext';

export default function LivePage() {
  const navigate = useNavigate();
  const { play } = usePlayer();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = 'Ao Vivo — Rádio Tatuapé FM | Ouça agora';
    const meta = document.querySelector('meta[name="description"]');
    const previousDescription = meta?.getAttribute('content') ?? null;
    meta?.setAttribute(
      'content',
      'Ouça a Rádio Tatuapé FM ao vivo: player, música atual, capa do álbum e últimas músicas. Classic Rock, Hard Rock e Heavy Metal 24 horas.'
    );
    window.scrollTo({ top: 0 });
    return () => {
      document.title = previousTitle;
      if (meta && previousDescription !== null) meta.setAttribute('content', previousDescription);
    };
  }, []);

  function listenLive() {
    play();
    document.querySelector('#player-aovivo')?.scrollIntoView({ behavior: 'smooth' });
  }

  function goToRequests() {
    navigate('/');
    setTimeout(() => {
      document.querySelector('#pedidos')?.scrollIntoView({ behavior: 'smooth' });
    }, 400);
  }

  async function shareLive() {
    const url = 'https://juliocamposmachado.github.io/radio-tatuape-fm-site/aovivo';
    try {
      if (navigator.share) {
        await navigator.share({ title: 'Rádio Tatuapé FM — Ao Vivo', url });
        return;
      }
      await navigator.clipboard.writeText(url);
    } catch {
      // Sharing cancelled or unavailable: nothing to do.
    }
  }

  return (
    <div className="min-h-screen bg-rock-black">
      <Header onListenLive={listenLive} />
      <main>
        <section id="player-aovivo" className="relative overflow-hidden pt-28 sm:pt-32">
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-rock-red/10 via-transparent to-transparent" />
          <div className="container-rock relative">
            <div className="mx-auto mb-10 max-w-2xl text-center">
              <p className="section-eyebrow">
                <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full bg-rock-red align-middle" />
                Transmissão ao vivo
              </p>
              <h1 className="section-title">AO VIVO</h1>
              <p className="mt-4 font-condensed text-base text-white/60 sm:text-lg">
                A Rádio Tatuapé FM tocando agora, direto do nosso servidor: aperte o play, veja a
                capa da música e peça a sua pelo WhatsApp.
              </p>
              <div className="mt-6 flex flex-col items-center justify-center gap-3 sm:flex-row">
                <button onClick={goToRequests} className="btn-rock-primary w-full sm:w-auto">
                  <MessageCircle className="h-5 w-5" /> Pedir música
                </button>
                <button onClick={shareLive} className="btn-rock-ghost w-full sm:w-auto">
                  <Share2 className="h-5 w-5" /> Compartilhar ao vivo
                </button>
              </div>
            </div>
            <div className="mx-auto max-w-3xl">
              <RadioPlayer />
            </div>
          </div>
        </section>
        <NowPlaying />
        <section className="relative py-6">
          <div className="container-rock text-center">
            <button onClick={goToRequests} className="btn-rock-primary">
              <MessageCircle className="h-5 w-5" /> Pedir música pelo WhatsApp
            </button>
            <p className="mt-4 font-condensed text-sm text-white/50">
              Quer a programação completa?{' '}
              <Link to="/" className="text-rock-gold underline-offset-4 transition hover:text-rock-red-bright hover:underline">
                Voltar para a página inicial
              </Link>
            </p>
          </div>
        </section>
        <History />
      </main>
      <Footer />
    </div>
  );
}
