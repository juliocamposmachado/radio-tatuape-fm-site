import { useState } from 'react';
import { Heart, Megaphone, MessageCircle, Music2, Repeat2, Users } from 'lucide-react';
import { useRadioStatus, parseSong } from '@/hooks/useRadioStatus';
import { WHATSAPP_DISPLAY, WHATSAPP_GROUP_URL, whatsappLink } from '@/data/site';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-rock-black/60 px-4 py-3 text-white placeholder:text-white/30 outline-none transition focus:border-rock-red/60';

type Mode = 'pedido' | 'dedicatoria' | 'anuncio';

const MODES: Array<{ key: Mode; label: string; icon: typeof Music2 }> = [
  { key: 'pedido', label: 'Pedir música', icon: Music2 },
  { key: 'dedicatoria', label: 'Dedicatória', icon: Heart },
  { key: 'anuncio', label: 'Anunciar no rádio', icon: Megaphone },
];

export default function RequestSong() {
  const { metadata } = useRadioStatus();
  const current = parseSong(metadata.currentSong);
  const [mode, setMode] = useState<Mode>('pedido');
  const [nome, setNome] = useState('');
  const [musica, setMusica] = useState('');
  const [artista, setArtista] = useState('');
  const [recado, setRecado] = useState('');
  const [sent, setSent] = useState(false);

  const hasCurrent = Boolean(current.artist || current.title);
  const canSend = mode === 'anuncio' ? nome.trim().length > 0 : musica.trim().length > 0;

  function fillFromCurrent() {
    setMusica(current.title || '');
    setArtista(current.artist || '');
    setMode('pedido');
  }

  function handleSubmit() {
    if (!canSend) return;
    const lines: string[] = [];
    if (mode === 'anuncio') {
      lines.push('Olá! Quero anunciar na Rádio Tatuapé FM.');
      if (nome.trim()) lines.push(`Meu nome/empresa: ${nome.trim()}`);
      if (recado.trim()) lines.push(recado.trim());
    } else {
      lines.push(mode === 'dedicatoria' ? 'Olá, DJ Muse! Quero fazer uma dedicatória.' : 'Olá, DJ Muse! Quero pedir uma música.');
      if (nome.trim()) lines.push(`Sou ${nome.trim()}.`);
      lines.push(`Música: ${musica.trim()}${artista.trim() ? ` — ${artista.trim()}` : ''}`);
      if (recado.trim()) lines.push(recado.trim());
    }
    lines.push('(Pedido pelo site radiotatuapefm.bolt.host)');
    window.open(whatsappLink(lines.join('\n')), '_blank', 'noopener,noreferrer');
    setSent(true);
  }

  return (
    <section id="pedidos" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Você no ar</p>
          <h2 className="section-title mt-2">PEÇA SUA MÚSICA</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            Pedidos, dedicatórias e anúncios chegam direto no WhatsApp da rádio
            ({WHATSAPP_DISPLAY}) e o DJ Muse atende nos blocos ao vivo.
          </p>
        </div>

        <div className="mx-auto mt-12 max-w-2xl rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite p-6 shadow-metal sm:p-10">
          {/* Mode chips */}
          <div className="flex flex-wrap justify-center gap-2">
            {MODES.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setMode(key)}
                className={`flex items-center gap-2 rounded-full px-4 py-2 font-condensed text-sm uppercase tracking-wider transition ${
                  mode === key
                    ? 'bg-rock-red text-white shadow-glow'
                    : 'border border-white/10 text-white/60 hover:border-rock-red/50 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {label}
              </button>
            ))}
          </div>

          <div className="mt-8 space-y-4">
            <input
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              placeholder={mode === 'anuncio' ? 'Seu nome ou empresa' : 'Seu nome (como o DJ Muse te chama no ar)'}
              className={INPUT_CLASS}
              maxLength={60}
            />
            {mode !== 'anuncio' && (
              <div className="grid gap-4 sm:grid-cols-2">
                <input
                  value={musica}
                  onChange={(e) => setMusica(e.target.value)}
                  placeholder="Nome da música *"
                  className={INPUT_CLASS}
                  maxLength={80}
                />
                <input
                  value={artista}
                  onChange={(e) => setArtista(e.target.value)}
                  placeholder="Artista / banda"
                  className={INPUT_CLASS}
                  maxLength={80}
                />
              </div>
            )}
            <textarea
              value={recado}
              onChange={(e) => setRecado(e.target.value)}
              placeholder={
                mode === 'dedicatoria'
                  ? 'Para quem vai a dedicatória? Escreva seu recado...'
                  : mode === 'anuncio'
                    ? 'Conte o que você quer anunciar...'
                    : 'Recado para o DJ Muse (opcional)'
              }
              className={`${INPUT_CLASS} min-h-[96px] resize-y`}
              maxLength={300}
            />
          </div>

          {hasCurrent && mode !== 'anuncio' && (
            <button
              onClick={fillFromCurrent}
              className="mt-4 flex items-center gap-2 font-condensed text-sm uppercase tracking-wider text-rock-gold transition hover:text-white"
            >
              <Repeat2 className="h-4 w-4" />
              Pedir de novo a que está tocando: {current.artist}
              {current.title ? ` — ${current.title}` : ''}
            </button>
          )}

          <div className="mt-8 mb-6 flex flex-col gap-3 sm:flex-row">
            <button
              onClick={handleSubmit}
              disabled={!canSend}
              className={`btn-rock-primary flex flex-1 items-center justify-center gap-2 ${
                !canSend ? 'cursor-not-allowed opacity-40' : ''
              }`}
            >
              <MessageCircle className="h-5 w-5" />
              Enviar pelo WhatsApp
            </button>
            <a
              href={WHATSAPP_GROUP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-rock-ghost flex flex-1 items-center justify-center gap-2"
            >
              <Users className="h-5 w-5" />
              Grupo de ouvintes
            </a>
          </div>

          {!canSend && (
            <p className="mt-3 text-center font-condensed text-xs uppercase tracking-wider text-white/40">
              {mode === 'anuncio' ? 'Preencha seu nome para enviar' : 'Preencha o nome da música para enviar'}
            </p>
          )}
          {sent && (
            <p className="mt-3 text-center font-condensed text-sm text-rock-gold">
              Pedido montado! É só confirmar o envio lá no WhatsApp. 🎸
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
