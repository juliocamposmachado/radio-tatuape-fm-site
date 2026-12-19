import {
  Sun,
  MoonStar,
  Disc3,
  Radio,
  Clock3,
  MessageCircle,
  Users,
  Youtube,
  Instagram,
  Facebook,
  AtSign,
  ChevronRight,
  Headphones,
  Sparkles,
  Mic,
  Crown,
} from 'lucide-react';
import { RADIO, SOCIAL_LINKS, WHATSAPP_GROUP_URL, whatsappLink } from '@/data/site';

function scrollToId(id: string) {
  document.querySelector(id)?.scrollIntoView({ behavior: 'smooth' });
}

const NEWS = [
  {
    icon: Sun,
    tag: 'Programas ao vivo',
    title: 'Manhã DJ Muse: o dia começa com rock',
    text: 'Todos os dias, das 06h às 10h, o DJ Muse abre a manhã ao vivo com sertanejo, anos 80 e clássicos que acordam São Paulo. Café passado, volume no talo e a guitarra falando mais alto.',
    target: '#programacao',
    cta: 'Ver a grade',
  },
  {
    icon: MoonStar,
    tag: 'Programas ao vivo',
    title: 'Noite DJ Muse: pedidos e dedicatórias',
    text: 'Das 22h às 02h, o DJ Muse comanda a noite ao vivo recebendo pedidos e dedicatórias dos ouvintes pelo WhatsApp. A sua música pode ser a próxima a tocar.',
    target: '#pedidos',
    cta: 'Pedir música',
  },
  {
    icon: Disc3,
    tag: 'Dicas do Rock',
    title: 'B-Sides: o lado que você quase não ouve',
    text: 'Além dos clássicos, a Tatuapé FM gira raridades e lados B que viraram favoritos dos fãs. É a chance de redescobrir aquela faixa escondida do seu disco preferido.',
    target: '#radio',
    cta: 'Ouvir agora',
  },
  {
    icon: Radio,
    tag: 'Bastidores',
    title: 'Transmissão ao vivo, 24 horas no ar',
    text: 'A Rádio Tatuapé FM transmite ao vivo 24 horas por dia em 128kbps, com o status da música em tempo real aqui no site: capa, artista e o que tocou antes.',
    target: '/aovivo',
    cta: 'Abrir página Ao Vivo',
  },
];

export function NewsSection() {
  return (
    <section id="noticias" className="relative scroll-mt-24 py-20 sm:py-24">
      <div className="container-rock">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="section-eyebrow">Editorial</p>
          <h2 className="section-title">NOTÍCIAS &amp; DICAS DO ROCK</h2>
          <p className="mt-4 font-condensed text-base text-white/60 sm:text-lg">
            Bastidores, programas ao vivo e dicas para quem vive o rock todos os dias.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          {NEWS.map((post) => (
            <article key={post.title} className="card-rock group flex flex-col p-6">
              <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red-bright transition group-hover:shadow-glow">
                <post.icon className="h-5 w-5" />
              </span>
              <p className="font-condensed text-xs font-semibold uppercase tracking-[0.2em] text-rock-red">
                {post.tag}
              </p>
              <h3 className="mt-2 font-display text-xl leading-snug tracking-wide text-white">
                {post.title}
              </h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-white/60">{post.text}</p>
              {post.target.startsWith('/') ? (
                <a
                  href={post.target}
                  className="mt-5 inline-flex items-center gap-1 font-condensed text-sm font-semibold uppercase tracking-wider text-rock-gold transition hover:text-rock-red-bright"
                >
                  {post.cta} <ChevronRight className="h-4 w-4" />
                </a>
              ) : (
                <button
                  onClick={() => scrollToId(post.target)}
                  className="mt-5 inline-flex items-center gap-1 text-left font-condensed text-sm font-semibold uppercase tracking-wider text-rock-gold transition hover:text-rock-red-bright"
                >
                  {post.cta} <ChevronRight className="h-4 w-4" />
                </button>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export function TeamSection() {
  return (
    <section id="equipe" className="relative scroll-mt-24 py-20 sm:py-24">
      <div className="container-rock">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="section-eyebrow">Quem faz a rádio</p>
          <h2 className="section-title">EQUIPE</h2>
          <p className="mt-4 font-condensed text-base text-white/60 sm:text-lg">
            A voz que comanda o microfone e quem criou a Tatuapé FM.
          </p>
        </div>
        <div className="mx-auto grid max-w-4xl gap-5 md:grid-cols-2">
          <article className="card-rock p-6 text-center sm:p-8">
            <div className="relative mx-auto mb-5 flex h-28 w-28 items-center justify-center rounded-full border-4 border-rock-metal bg-rock-black p-1.5 shadow-glow">
              <span className="absolute inset-1 rounded-full border border-rock-red/50" />
              <img
                src={import.meta.env.BASE_URL + 'logo_site_radio_tatuape_fm_.png'}
                alt="DJ Muse — Rádio Tatuapé FM"
                className="relative h-full w-full rounded-full object-contain"
              />
            </div>
            <p className="flex items-center justify-center gap-2 font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-rock-red">
              <Mic className="h-4 w-4" /> Locutor IA
            </p>
            <h3 className="mt-2 font-display text-3xl tracking-wide text-white">DJ MUSE</h3>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/60">
              A voz da Rádio Tatuapé FM: apresenta os programas ao vivo, recebe os pedidos dos
              ouvintes e mantém o rock tocando sem parar.
            </p>
            <div className="mt-5 space-y-2 text-left">
              <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-rock-black/40 px-4 py-2.5 font-condensed text-sm text-white/80">
                <Sun className="h-4 w-4 shrink-0 text-rock-gold" /> Manhã DJ Muse — 06h às 10h, todos os dias
              </p>
              <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-rock-black/40 px-4 py-2.5 font-condensed text-sm text-white/80">
                <MoonStar className="h-4 w-4 shrink-0 text-rock-gold" /> Noite DJ Muse — 22h às 02h, todos os dias
              </p>
            </div>
            <button onClick={() => scrollToId('#pedidos')} className="btn-rock-primary mt-6 w-full">
              Pedir música ao DJ Muse
            </button>
          </article>
          <article className="card-rock p-6 text-center sm:p-8">
            <div className="relative mx-auto mb-5 flex h-28 w-28 items-center justify-center rounded-full border-4 border-rock-metal bg-rock-black shadow-glow">
              <span className="absolute inset-1 rounded-full border border-rock-red/50" />
              <span className="font-display text-4xl tracking-wide text-rock-red-bright">JC</span>
            </div>
            <p className="flex items-center justify-center gap-2 font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-rock-red">
              <Crown className="h-4 w-4" /> CEO e fundador
            </p>
            <h3 className="mt-2 font-display text-3xl tracking-wide text-white">
              JULIO CESAR CAMPOS MACHADO
            </h3>
            <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/60">
              Criador da Rádio Tatuapé FM, a rádio de quem acredita que grandes músicas não têm
              prazo de validade: clássicos, raridades, B-Sides e novas bandas mantendo viva a
              essência do Rock.
            </p>
            <div className="mt-5 space-y-2 text-left">
              <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-rock-black/40 px-4 py-2.5 font-condensed text-sm text-white/80">
                <Clock3 className="h-4 w-4 shrink-0 text-rock-gold" /> No comando da rádio, da grade ao servidor próprio
              </p>
              <p className="flex items-center gap-2 rounded-xl border border-white/10 bg-rock-black/40 px-4 py-2.5 font-condensed text-sm text-white/80">
                <Headphones className="h-4 w-4 shrink-0 text-rock-gold" /> {RADIO.slogan}
              </p>
            </div>
            <a
              href={whatsappLink('Olá! Quero falar com a Rádio Tatuapé FM.')}
              target="_blank"
              rel="noreferrer"
              className="btn-rock-ghost mt-6 w-full"
            >
              Falar com a rádio
            </a>
          </article>
        </div>
      </div>
    </section>
  );
}

export function PromoSection() {
  return (
    <section aria-label="Promoções e participação" className="relative py-4 sm:py-6">
      <div className="container-rock">
        <div className="card-rock relative overflow-hidden p-6 sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-rock-red/15 blur-3xl" />
          <div className="relative flex flex-col items-start gap-5 md:flex-row md:items-center md:justify-between">
            <div className="max-w-xl">
              <p className="flex items-center gap-2 font-condensed text-xs font-semibold uppercase tracking-[0.25em] text-rock-red">
                <Sparkles className="h-4 w-4" /> Promoções &amp; Participação
              </p>
              <h3 className="mt-2 font-display text-2xl tracking-wide text-white sm:text-3xl">
                SUA MÚSICA PODE SER A PRÓXIMA A TOCAR
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/60">
                Peça sua música, mande uma dedicatória ou participe do Grupo de Ouvintes no
                WhatsApp. Os pedidos chegam direto para o DJ Muse durante os programas ao vivo.
              </p>
            </div>
            <div className="flex w-full flex-col gap-3 sm:w-auto sm:flex-row md:flex-col lg:flex-row">
              <button onClick={() => scrollToId('#pedidos')} className="btn-rock-primary whitespace-nowrap">
                <MessageCircle className="h-5 w-5" /> Pedir música agora
              </button>
              <a href={WHATSAPP_GROUP_URL} target="_blank" rel="noreferrer" className="btn-rock-ghost whitespace-nowrap">
                <Users className="h-5 w-5" /> Grupo de Ouvintes
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

const LISTEN_SHORTCUTS = [
  { label: 'Player Oficial', hint: 'Ouça aqui no site', target: '#radio' },
  { label: 'RádioStream321', hint: 'Plataforma parceira', href: RADIO.radiostream321 },
  {
    label: 'TuneYou',
    hint: 'Grátis no app e navegador',
    href: 'https://tuneyou.com/radio/br/r%C3%A1dio-tatuap%C3%A9-fm',
  },
  {
    label: 'TuneIn',
    hint: 'Busque “Tatuapé FM”',
    href: 'https://tunein.com/radio/Rádio-Tatuape-FM-s366069/',
  },
  {
    label: 'Radios.com.br',
    hint: 'Ouça e vote na rádio',
    href: 'https://www.radios.com.br/aovivo/radio-tatuape-fm/186644',
  },
  {
    label: 'OnlineRadioBox',
    hint: 'Player e grade no app',
    href: 'https://onlineradiobox.com/br/tatuape/',
  },
  { label: 'Alexa', hint: '“Alexa, abrir rádio tatuapé rock”', target: '#onde-ouvir' },
  { label: 'Grupo de Ouvintes', hint: 'Pedidos no WhatsApp', href: WHATSAPP_GROUP_URL },
];

export function ListenStrip() {
  return (
    <section aria-label="Onde ouvir — atalhos" className="relative py-10 sm:py-12">
      <div className="container-rock">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="section-eyebrow !text-left">Onde ouvir</p>
            <h2 className="font-display text-2xl tracking-wide text-white sm:text-3xl">
              A TATUAPÉ FM EM TODAS AS TELAS
            </h2>
          </div>
          <button
            onClick={() => scrollToId('#onde-ouvir')}
            className="inline-flex items-center gap-1 font-condensed text-sm font-semibold uppercase tracking-wider text-rock-gold transition hover:text-rock-red-bright"
          >
            Ver todas as opções <ChevronRight className="h-4 w-4" />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4">
          {LISTEN_SHORTCUTS.map((item) =>
            item.href ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noreferrer"
                className="card-rock group flex flex-col items-start gap-1 p-4"
              >
                <Headphones className="mb-1 h-5 w-5 text-rock-red-bright transition group-hover:scale-110" />
                <span className="font-condensed text-sm font-semibold uppercase tracking-wider text-white">
                  {item.label}
                </span>
                <span className="text-xs leading-snug text-white/50">{item.hint}</span>
              </a>
            ) : (
              <button
                key={item.label}
                onClick={() => scrollToId(item.target ?? '#radio')}
                className="card-rock group flex flex-col items-start gap-1 p-4 text-left"
              >
                <Headphones className="mb-1 h-5 w-5 text-rock-red-bright transition group-hover:scale-110" />
                <span className="font-condensed text-sm font-semibold uppercase tracking-wider text-white">
                  {item.label}
                </span>
                <span className="text-xs leading-snug text-white/50">{item.hint}</span>
              </button>
            )
          )}
        </div>
      </div>
    </section>
  );
}

const GALLERY_ICONS: Record<string, typeof Youtube> = {
  youtube: Youtube,
  instagram: Instagram,
  facebook: Facebook,
  threads: AtSign,
};

const GALLERY_TEXT: Record<string, string> = {
  youtube: 'Vídeos e lives do canal oficial da rádio.',
  instagram: 'Bastidores, clássicos e novidades do rock.',
  threads: 'A conversa diária com os ouvintes.',
  facebook: 'Comunidade e novidades da Tatuapé FM.',
};

export function GallerySection() {
  const channels = SOCIAL_LINKS.filter((s) => ['youtube', 'instagram', 'threads', 'facebook'].includes(s.key));
  return (
    <section id="galeria" className="relative scroll-mt-24 py-20 sm:py-24">
      <div className="container-rock">
        <div className="mx-auto mb-12 max-w-2xl text-center">
          <p className="section-eyebrow">Vídeos &amp; redes oficiais</p>
          <h2 className="section-title">GALERIA &amp; LIVES</h2>
          <p className="mt-4 font-condensed text-base text-white/60 sm:text-lg">
            O player visual aqui da home sincroniza o vídeo da música que está tocando. Para mais
            vídeos e lives, siga os canais oficiais da rádio.
          </p>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {channels.map((channel) => {
            const Icon = GALLERY_ICONS[channel.key] ?? Radio;
            return (
              <a
                key={channel.key}
                href={channel.href}
                target="_blank"
                rel="noreferrer"
                className="card-rock group flex flex-col p-6"
              >
                <span className="mb-4 flex h-11 w-11 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red-bright transition group-hover:shadow-glow">
                  <Icon className="h-5 w-5" />
                </span>
                <h3 className="font-display text-xl tracking-wide text-white">{channel.label}</h3>
                <p className="mt-1 font-condensed text-sm text-rock-gold">{channel.handle}</p>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-white/60">
                  {GALLERY_TEXT[channel.key]}
                </p>
                <span className="mt-5 inline-flex items-center gap-1 font-condensed text-sm font-semibold uppercase tracking-wider text-rock-gold transition group-hover:text-rock-red-bright">
                  Abrir canal <ChevronRight className="h-4 w-4" />
                </span>
              </a>
            );
          })}
        </div>
        <div className="mt-8 text-center">
          <button onClick={() => scrollToId('#radio')} className="btn-rock-ghost">
            Ver o player visual sincronizado
          </button>
        </div>
      </div>
    </section>
  );
}
