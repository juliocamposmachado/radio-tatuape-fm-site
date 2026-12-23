import { useEffect, useState } from 'react';
import { Menu, X, Play, Radio } from 'lucide-react';
import InstallAppButton from '@/components/InstallAppButton';
import MusinhoAurora from '@/components/MusinhoAurora';
import { Link, useNavigate } from 'react-router-dom';import { NAV_LINKS, RADIO } from '@/data/site';
import { usePlayer } from '@/context/PlayerContext';

interface HeaderProps {
  onListenLive: () => void;
}

export default function Header({ onListenLive }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const { status } = usePlayer();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  function handleNav(href: string) {
    setOpen(false);
    const el = document.querySelector(href);
    if (el) { el.scrollIntoView({ behavior: 'smooth' }); return; } navigate('/'); setTimeout(() => { document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' }); }, 400);
  }

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-all duration-300 lg:left-[72px] ${
        scrolled
          ? 'border-b border-rock-red/20 bg-rock-black/95 shadow-[0_8px_30px_rgba(0,0,0,0.6)] backdrop-blur-xl'
          : 'border-b border-transparent bg-rock-black/40 backdrop-blur-sm'
      }`}
    >
      <div className="container-rock flex items-center justify-between py-3">
        {/* Logo */}
        <button
          onClick={() => handleNav('#inicio')}
          className="flex items-center gap-4 text-left transition-transform duration-200 hover:scale-[1.02] sm:gap-5"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-full border border-rock-red/60 bg-rock-red/10 shadow-glow sm:h-11 sm:w-11">
            <Radio className="h-5 w-5 text-rock-red" />
          </span>
          <span className="font-display text-xl tracking-wide text-white sm:text-2xl">
            {RADIO.name}
          </span>
        </button>

        {/* Desktop nav */}
        {/* Navegacao desktop: trilho lateral (SideRail). Links do topo so no menu mobile. */}
        <nav className="hidden">
          {NAV_LINKS.map((link) => (
            <button
              key={link.href}
              onClick={() => handleNav(link.href)}
              className="nav-link py-2"
            >
              {link.label}
            </button>
          ))}          <Link to="/aovivo" className="nav-link flex items-center gap-1.5 py-2 font-semibold text-rock-red-bright"><span className="h-2 w-2 animate-pulse rounded-full bg-rock-red" />AO VIVO</Link><button onClick={() => handleNav('#noticias')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">NOTÍCIAS</button><button onClick={() => handleNav('#equipe')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">EQUIPE</button>
        </nav>

        {/* Listen live + hamburger */}
        <div className="flex items-center gap-2">
          <button
            onClick={onListenLive}
            className="btn-rock-primary hidden h-10 px-5 py-0 text-sm sm:inline-flex"
          >
            <Play className="h-4 w-4" fill="currentColor" />
            {status === 'playing' ? 'Ouvindo' : 'Ouvir Ao Vivo'}
          </button>
          <button
            onClick={() => setOpen((o) => !o)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-white/10 text-white lg:hidden"
            aria-label="Menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile menu */}
      {open && (
        <nav className="border-t border-white/10 bg-rock-black/95 backdrop-blur-md lg:hidden">
          <div className="container-rock flex flex-col py-3">
            {NAV_LINKS.map((link) => (
              <button
                key={link.href}
                onClick={() => handleNav(link.href)}
                className="border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 transition hover:text-rock-red"
              >
                {link.label}
              </button>
            ))}             <Link to="/aovivo" onClick={() => setOpen(false)} className="flex items-center gap-2 border-b border-white/5 py-4 font-condensed text-base font-semibold uppercase tracking-wider text-rock-red-bright"><span className="h-2 w-2 animate-pulse rounded-full bg-rock-red" />AO VIVO</Link><button onClick={() => handleNav('#noticias')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">NOTÍCIAS</button><button onClick={() => handleNav('#equipe')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">EQUIPE</button>             <button onClick={() => handleNav('#noticias')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">NOTÍCIAS</button>             <button onClick={() => handleNav('#equipe')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">EQUIPE</button>          <Link to="/aovivo" className="nav-link flex items-center gap-1.5 py-2 font-semibold text-rock-red-bright"><span className="h-2 w-2 animate-pulse rounded-full bg-rock-red" />AO VIVO</Link><button onClick={() => handleNav('#noticias')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">NOTÍCIAS</button><button onClick={() => handleNav('#equipe')} className="nav-link border-b border-white/5 py-4 text-left font-condensed text-base uppercase tracking-wider text-white/80 lg:border-b-0 lg:py-2">EQUIPE</button>
            <InstallAppButton className="mt-4 w-full justify-center" />
            {/* Chat do DJ Musinho (Julio, 2026-12-19 19:23) */}
            <button
              onClick={() => {
                setOpen(false);
                window.dispatchEvent(new CustomEvent('musinho:abrir-chat'));
              }}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 font-condensed text-base font-semibold uppercase tracking-wider text-white transition hover:bg-emerald-500"
            >
              <span className="relative block h-6 w-6 shrink-0 overflow-hidden rounded-full bg-[#071018]">
                <MusinhoAurora tamanho={24} className="absolute inset-0 h-full w-full" />
              </span>
              Falar com o DJ Musinho
            </button>
            <button
              onClick={() => {
                setOpen(false);
                onListenLive();
              }}
              className="btn-rock-primary mt-4 w-full"
            >
              <Play className="h-4 w-4" fill="currentColor" />
              Ouvir Ao Vivo
            </button>
          </div>
        </nav>
      )}
    </header>
  );
}
