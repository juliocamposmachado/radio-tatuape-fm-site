import { useLocation, useNavigate } from 'react-router-dom';
import {
  Home,
  Radio,
  Play,
  CalendarClock,
  Trophy,
  Newspaper,
  Users,
  Music4,
  Disc3,
  Headphones,
  Images,
  MessageCircle,
  FlaskConical,
  Download,
  Eye,
  EyeOff,
} from 'lucide-react';
import { useInstallPrompt } from '@/hooks/useInstallPrompt';
import MusinhoAurora from '@/components/MusinhoAurora';

type RailItem = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  sectionId?: string;
  route?: string;
  external?: string;
  highlight?: boolean;
};

const ITEMS: RailItem[] = [
  { label: 'Início', icon: Home, sectionId: 'inicio' },
  { label: 'Ao Vivo', icon: Radio, route: '/aovivo', highlight: true },
  { label: 'Ouvir Agora', icon: Play, sectionId: 'radio' },
  { label: 'Programação', icon: CalendarClock, sectionId: 'programacao' },
  { label: 'Mais Tocadas', icon: Trophy, sectionId: 'mais-tocadas' },
  { label: 'Notícias', icon: Newspaper, sectionId: 'noticias' },
  { label: 'Equipe', icon: Users, sectionId: 'equipe' },
  { label: 'Pedir Música', icon: Music4, sectionId: 'pedidos' },
  { label: 'Jukebox', icon: Disc3, sectionId: 'jukebox', highlight: true },
  { label: 'Onde Ouvir', icon: Headphones, sectionId: 'onde-ouvir' },
  { label: 'Galeria & Lives', icon: Images, sectionId: 'galeria' },
  { label: 'WhatsApp da rádio', icon: MessageCircle, external: 'https://wa.me/5511970603441' },
];

const HEADER_OFFSET = 140; // MiniPlayer (topo) + Header fixo + respiro

function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  const top = el.getBoundingClientRect().top + window.scrollY - HEADER_OFFSET;
  window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
}

/**
 * Trilho lateral de ícones (desktop ≥1024px), inspirado no conceito de
 * navegação lateral de portais de rádio. No celular ele não aparece:
 * a navegação mobile atual continua valendo.
 */
interface SideRailProps {
  heroRecolhido: boolean;
  onToggleHero: () => void;
}

export default function SideRail({ heroRecolhido, onToggleHero }: SideRailProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const { canInstall, promptInstall } = useInstallPrompt();

  const go = (item: RailItem) => {
    if (item.external) {
      window.open(item.external, '_blank', 'noopener,noreferrer');
      return;
    }
    if (item.route) {
      navigate(item.route);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (item.sectionId) {
      if (location.pathname !== '/') {
        navigate('/');
        window.setTimeout(() => scrollToSection(item.sectionId!), 400);
      } else {
        scrollToSection(item.sectionId);
      }
    }
  };

  return (
    <nav
      aria-label="Navegação principal"
      className="fixed inset-y-0 left-0 z-40 hidden w-[72px] flex-col items-center gap-0.5 border-r border-white/10 bg-zinc-950/95 py-3 backdrop-blur lg:flex"
    >
      <button
        type="button"
        onClick={() => go(ITEMS[0])}
        aria-label="Rádio Tatuapé FM — voltar ao início"
        className="group relative mb-3 flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-600/15 ring-1 ring-red-500/40 transition hover:bg-red-600/30"
      >
        <Radio className="h-5 w-5 text-red-500" />
        <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
          Rádio Tatuapé FM
        </span>
      </button>

      {ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.route ? location.pathname === item.route : false;
        return (
          <button
            key={item.label}
            type="button"
            onClick={() => go(item)}
            aria-label={item.label}
            className={`group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
              active
                ? 'bg-red-600 text-white'
                : item.highlight
                  ? 'text-red-500 hover:bg-red-600/15'
                  : 'text-zinc-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            <Icon className="h-5 w-5" />
            {item.highlight && !active && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 animate-pulse rounded-full bg-red-500" />
            )}
            <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
              {item.label}
            </span>
          </button>
        );
      })}

      {/* Chat do DJ Musinho (Julio, 2026-12-19 19:23): entrada fácil de
          achar na barra lateral, além do botão flutuante verde. */}
      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent('musinho:abrir-chat'))}
        aria-label="Falar com o DJ Musinho"
        className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition hover:bg-emerald-600/20"
      >
        <span className="relative block h-7 w-7">
          <MusinhoAurora tamanho={28} className="absolute inset-0 h-full w-full" />
        </span>
        <span className="absolute right-1 top-1 h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
        <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
          Falar com o DJ Musinho
        </span>
      </button>

      {/* Musinho Lab (Julio, 2026-12-23): botão logo abaixo do chat,
          para testar o cérebro novo numa página separada, sem mexer
          no site nem no Musinho oficial. */}
      <button
        type="button"
        onClick={() => go({ label: 'Musinho Lab (teste)', icon: FlaskConical, route: '/musinho-lab' })}
        aria-label="Musinho Lab — cérebro novo em teste"
        className={`group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
          location.pathname === '/musinho-lab'
            ? 'bg-emerald-600 text-white'
            : 'text-emerald-400 hover:bg-emerald-600/20'
        }`}
      >
        <FlaskConical className="h-5 w-5" />
        <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
          Musinho Lab (teste)
        </span>
      </button>

      <div className="mt-auto flex flex-col items-center gap-1 pt-3">
        {location.pathname === '/' && (
          <button
            type="button"
            onClick={onToggleHero}
            aria-pressed={heroRecolhido}
            aria-label={heroRecolhido ? 'Mostrar o texto da primeira página' : 'Recolher o texto da primeira página'}
            className={`group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
              heroRecolhido
                ? 'bg-red-600 text-white'
                : 'text-zinc-400 hover:bg-white/10 hover:text-white'
            }`}
          >
            {heroRecolhido ? <Eye className="h-5 w-5" /> : <EyeOff className="h-5 w-5" />}
            <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
              {heroRecolhido ? 'Mostrar texto' : 'Recolher texto'}
            </span>
          </button>
        )}
        {canInstall && (
          <button
            type="button"
            onClick={promptInstall}
            aria-label="Instalar o app da rádio"
            className="group relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-zinc-400 transition hover:bg-white/10 hover:text-white"
          >
            <Download className="h-5 w-5" />
            <span className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-md bg-zinc-900 px-2 py-1 text-xs font-medium text-white shadow-lg ring-1 ring-white/10 group-hover:block">
              Instalar o app
            </span>
          </button>
        )}
      </div>
    </nav>
  );
}
