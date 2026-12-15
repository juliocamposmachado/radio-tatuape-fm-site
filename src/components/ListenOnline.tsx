import { MessageCircle, Play, ExternalLink, Globe, Radio, Speaker, Users } from 'lucide-react';
import { RADIO, WHATSAPP_GROUP_URL, whatsappLink } from '@/data/site';
import { usePlayer } from '@/context/PlayerContext';

interface ListenOnlineProps {
  onListenLive: () => void;
}

export default function ListenOnline({ onListenLive }: ListenOnlineProps) {
  const { status, toggle } = usePlayer();
  const isPlaying = status === 'playing';

  function handleOfficial() {
    if (status === 'playing') toggle();
    else onListenLive();
  }

  return (
    <section id="onde-ouvir" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Disponibilidade</p>
          <h2 className="section-title mt-2">OUÇA A RÁDIO TATUAPÉ FM ONDE ESTIVER</h2>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {/* Official player */}
          <div className="card-rock flex flex-col items-center p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red">
              <Radio className="h-8 w-8" />
            </span>
            <h3 className="mt-5 font-display text-3xl tracking-wide text-white">
              Player Oficial
            </h3>
            <p className="mt-2 text-white/60">
              Ouça diretamente pelo nosso site. A melhor experiência, com player
              persistente e controle de volume.
            </p>
            <button onClick={handleOfficial} className="btn-rock-primary mt-6">
              <Play className="h-5 w-5" fill="currentColor" />
              {isPlaying ? 'Pausar' : 'Ouvir Agora'}
            </button>
          </div>

          {/* RadioStream321 */}
          <div className="card-rock flex flex-col items-center p-8 text-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full border border-rock-gold/40 bg-rock-gold/10 text-rock-gold">
              <Globe className="h-8 w-8" />
            </span>
            <h3 className="mt-5 font-display text-3xl tracking-wide text-white">
              RádioStream321
            </h3>
            <p className="mt-2 text-white/60">
              Rádio Tatuapé FM — RádioStream321. Ouça também pela plataforma parceira.
            </p>
            <a
              href={RADIO.radiostream321}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-rock-ghost mt-6"
            >
              <ExternalLink className="h-5 w-5" />
              Ouvir na RádioStream321
            </a>
          </div>
        </div>

        {/* Mais jeitos de ouvir e participar */}
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          <a
            href="https://tuneyou.com/radio/br/r%C3%A1dio-tatuap%C3%A9-fm"
            target="_blank"
            rel="noopener noreferrer"
            className="card-rock flex flex-col items-center p-6 text-center transition hover:border-rock-red/40"
          >
            <Globe className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">TuneYou</h3>
            <p className="mt-1 text-sm text-white/60">Ouça grátis no app e no navegador.</p>
          </a>

          <a
            href="https://tunein.com/search/?query=Radio%20Tatuape%20FM"
            target="_blank"
            rel="noopener noreferrer"
            className="card-rock flex flex-col items-center p-6 text-center transition hover:border-rock-red/40"
          >
            <Radio className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">TuneIn</h3>
            <p className="mt-1 text-sm text-white/60">Busque “Tatuapé FM” no TuneIn e favorite.</p>
          </a>

          <a
            href="https://www.radios.com.br/aovivo/radio-tatuape-fm/186644"
            target="_blank"
            rel="noopener noreferrer"
            className="card-rock flex flex-col items-center p-6 text-center transition hover:border-rock-red/40"
          >
            <Radio className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">Radios.com.br</h3>
            <p className="mt-1 text-sm text-white/60">Ouça e vote na Tatuapé FM no maior guia de rádios do Brasil.</p>
          </a>

          <a
            href="https://onlineradiobox.com/br/tatuape/"
            target="_blank"
            rel="noopener noreferrer"
            className="card-rock flex flex-col items-center p-6 text-center transition hover:border-rock-red/40"
          >
            <Globe className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">OnlineRadioBox</h3>
            <p className="mt-1 text-sm text-white/60">Player, grade e favoritos no app OnlineRadioBox.</p>
          </a>

          <div className="card-rock flex flex-col items-center p-6 text-center">
            <Speaker className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">Alexa</h3>
            <p className="mt-1 text-sm text-white/60">
              Diga: “Alexa, abrir rádio tatuapé rock”
            </p>
          </div>

          <a
            href={WHATSAPP_GROUP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="card-rock flex flex-col items-center p-6 text-center transition hover:border-rock-red/40"
          >
            <Users className="h-8 w-8 text-rock-gold" />
            <h3 className="mt-3 font-display text-xl tracking-wide text-white">Grupo de Ouvintes</h3>
            <p className="mt-1 text-sm text-white/60">Pedidos, enquetes e dedicatórias no WhatsApp.</p>
          </a>
        </div>

        <div className="mt-6 text-center">
          <a
            href={whatsappLink('Olá! Estou ouvindo a Rádio Tatuapé FM pelo site 🎸')}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-rock-ghost inline-flex items-center gap-2"
          >
            <MessageCircle className="h-4 w-4" />
            Falar com a rádio no WhatsApp
          </a>
        </div>
      </div>
    </section>
  );
}
