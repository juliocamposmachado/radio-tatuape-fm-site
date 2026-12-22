import { useEffect, useMemo, useState } from 'react';
import { Clapperboard, Play, Radio, X } from 'lucide-react';
import { JUKEBOX_API_URL } from '@/data/site';
import { usePlayer } from '@/context/PlayerContext';

/**
 * Sessão Videoclipe (pedido do Julio, 2026-12-22): programação estilo
 * MTV com os clipes REAIS aprovados do catálogo da rádio.
 *
 * Fonte: mesma API do catálogo da Jukebox que o site já usa
 * (video_id + clipe_aprovado + blocks). Nada inventado: só entra
 * clipe aprovado com vídeo. A busca por letras agrega o catálogo
 * (a API devolve no máximo 200 por consulta) e roda UMA vez, só
 * quando a seção abre — zero polling, aba leve.
 *
 * Som da rádio é prioridade: ao tocar um clipe, o stream pausa de
 * forma óbvia e o botão "Voltar pra rádio" retoma. Nunca dois
 * áudios juntos.
 */

interface Clipe {
  videoId: string;
  titulo: string;
  artista: string;
  blocos: string[];
  duracao: number;
}

const BLOCOS: Array<{ id: string; nome: string; inicio: number }> = [
  { id: '06h', nome: 'Manhã DJ Muse', inicio: 6 },
  { id: '10h', nome: 'Só Sucesso Anos 80', inicio: 10 },
  { id: '14h', nome: 'Rock Clássico', inicio: 14 },
  { id: '18h', nome: 'Hard Rock', inicio: 18 },
  { id: '22h', nome: 'Noite DJ Muse', inicio: 22 },
  { id: '00h', nome: 'Madrugada Deep House', inicio: 0 },
  { id: '02h', nome: 'Baladas Rock', inicio: 2 },
];

function blocoAtual(): string {
  const hora = Number(
    new Intl.DateTimeFormat('pt-BR', {
      hour: 'numeric',
      hour12: false,
      timeZone: 'America/Sao_Paulo',
    }).format(new Date()),
  );
  // Grade: 00h Deep House, 02h Baladas, 06h Manhã, 10h Anos 80,
  // 14h Rock Clássico, 18h Hard Rock, 22h Noite.
  if (hora >= 22) return '22h';
  if (hora >= 18) return '18h';
  if (hora >= 14) return '14h';
  if (hora >= 10) return '10h';
  if (hora >= 6) return '06h';
  if (hora >= 2) return '02h';
  return '00h';
}

const LETRAS = ['a', 'e', 'i', 'o', 'u', 'r', 's', 't', 'l', 'n', 'm', 'c'];

async function buscarClipes(): Promise<Clipe[]> {
  const porVideo = new Map<string, Clipe>();
  const respostas = await Promise.allSettled(
    LETRAS.map(async (letra) => {
      const resp = await fetch(`${JUKEBOX_API_URL}/catalog?q=${letra}&limit=200`);
      if (!resp.ok) throw new Error(String(resp.status));
      return resp.json() as Promise<{
        tracks?: Array<{
          artist?: string;
          title?: string;
          duration?: number;
          blocks?: string[];
          video_id?: string | null;
          clipe_aprovado?: boolean;
        }>;
      }>;
    }),
  );
  for (const r of respostas) {
    if (r.status !== 'fulfilled') continue;
    for (const tr of r.value.tracks || []) {
      if (!tr.clipe_aprovado || !tr.video_id) continue;
      if (!/^[A-Za-z0-9_-]{11}$/.test(tr.video_id)) continue;
      if (porVideo.has(tr.video_id)) continue;
      porVideo.set(tr.video_id, {
        videoId: tr.video_id,
        titulo: (tr.title || '').trim(),
        artista: (tr.artist || '').trim(),
        blocos: Array.isArray(tr.blocks) ? tr.blocks : [],
        duracao: tr.duration || 0,
      });
    }
  }
  return [...porVideo.values()].sort((a, b) =>
    (a.artista + a.titulo).localeCompare(b.artista + b.titulo, 'pt-BR'),
  );
}

export default function SessaoClipe() {
  const { status, play, pause } = usePlayer();
  const [clipes, setClipes] = useState<Clipe[] | null>(null);
  const [erro, setErro] = useState(false);
  const [bloco, setBloco] = useState<string>(blocoAtual());
  const [tocando, setTocando] = useState<Clipe | null>(null);
  const [radioPausadaPorClipe, setRadioPausadaPorClipe] = useState(false);

  useEffect(() => {
    let vivo = true;
    buscarClipes()
      .then((lista) => {
        if (vivo) setClipes(lista);
      })
      .catch(() => {
        if (vivo) setErro(true);
      });
    return () => {
      vivo = false;
    };
  }, []);

  const doBloco = useMemo(
    () => (clipes || []).filter((c) => c.blocos.includes(bloco)),
    [clipes, bloco],
  );
  const atual = blocoAtual();

  function assistir(clipe: Clipe) {
    if (status === 'playing' || status === 'connecting') {
      pause();
      setRadioPausadaPorClipe(true);
    }
    setTocando(clipe);
  }

  function voltarPraRadio() {
    setTocando(null);
    if (radioPausadaPorClipe) {
      play();
      setRadioPausadaPorClipe(false);
    }
  }

  return (
    <section id="sessao-clipe" className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-14">
      <div className="mb-2 flex items-center gap-3">
        <Clapperboard className="h-7 w-7 text-rock-gold" />
        <h2 className="text-3xl font-black uppercase tracking-wide text-white">
          Sessão Videoclipe
        </h2>
      </div>
      <p className="mb-1 text-white/70">
        Programação de clipes da casa, bloco a bloco — só clipe aprovado do
        catálogo da rádio. Escolha um bloco e toque para assistir.
      </p>
      <p className="mb-6 text-sm text-white/50">
        Rádio Tatuapé FM, criada por Julio Cesar Campos Machado.
      </p>

      <div className="mb-6 flex flex-wrap gap-2" role="tablist" aria-label="Blocos da grade">
        {BLOCOS.map((b) => (
          <button
            key={b.id}
            role="tab"
            aria-selected={bloco === b.id}
            onClick={() => setBloco(b.id)}
            className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
              bloco === b.id
                ? 'border-rock-gold bg-rock-gold/15 text-rock-gold'
                : 'border-white/15 text-white/70 hover:border-rock-gold hover:text-rock-gold'
            }`}
          >
            {b.id} {b.nome}
            {b.id === atual ? ' • agora' : ''}
          </button>
        ))}
      </div>

      {tocando && (
        <div className="mb-8 overflow-hidden rounded-2xl border border-rock-gold/40 bg-black">
          <div className="relative aspect-video w-full">
            <iframe
              key={tocando.videoId}
              src={`https://www.youtube.com/embed/${tocando.videoId}?autoplay=1&playsinline=1&rel=0&modestbranding=1`}
              title={`${tocando.artista ? `${tocando.artista} — ` : ''}${tocando.titulo}`}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 p-4">
            <p className="text-white">
              <span className="font-bold">{tocando.titulo}</span>
              {tocando.artista ? <span className="text-white/60"> — {tocando.artista}</span> : null}
              {radioPausadaPorClipe ? (
                <span className="block text-sm text-white/50">
                  Rádio pausada enquanto o clipe toca — nunca dois sons juntos.
                </span>
              ) : null}
            </p>
            <button
              onClick={voltarPraRadio}
              className="flex items-center gap-2 rounded-full bg-rock-gold px-4 py-2 font-bold text-black transition-opacity hover:opacity-90"
            >
              <Radio className="h-4 w-4" /> Voltar pra rádio
            </button>
          </div>
        </div>
      )}

      {erro && (
        <p className="rounded-xl border border-white/15 p-4 text-white/70">
          Não consegui carregar os clipes agora. A rádio segue no ar — tente
          abrir a Sessão Videoclipe de novo daqui a pouco.
        </p>
      )}
      {!erro && clipes === null && (
        <p className="text-white/60">Carregando os clipes aprovados do catálogo…</p>
      )}
      {!erro && clipes !== null && doBloco.length === 0 && (
        <p className="rounded-xl border border-white/15 p-4 text-white/70">
          Nenhum clipe aprovado neste bloco ainda. Escolha outro bloco da
          grade — a coleção cresce conforme os clipes são conferidos.
        </p>
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {doBloco.map((clipe) => (
          <button
            key={clipe.videoId}
            onClick={() => assistir(clipe)}
            className="group overflow-hidden rounded-xl border border-white/10 bg-white/5 text-left transition-colors hover:border-rock-gold/60"
            aria-label={`Assistir ${clipe.titulo}`}
          >
            <span className="relative block aspect-video w-full overflow-hidden bg-black">
              <img
                src={`https://i.ytimg.com/vi/${clipe.videoId}/hqdefault.jpg`}
                alt=""
                loading="lazy"
                className="h-full w-full object-cover opacity-90 transition-opacity group-hover:opacity-100"
              />
              <span className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-11 w-11 items-center justify-center rounded-full bg-black/60 text-white">
                  <Play className="ml-0.5 h-5 w-5" fill="currentColor" />
                </span>
              </span>
            </span>
            <span className="block p-3">
              <span className="block truncate font-semibold text-white">{clipe.titulo}</span>
              {clipe.artista ? (
                <span className="block truncate text-sm text-white/55">{clipe.artista}</span>
              ) : null}
            </span>
          </button>
        ))}
      </div>

      {clipes !== null && (
        <p className="mt-6 text-sm text-white/45">
          {clipes.length} clipes aprovados no catálogo · {doBloco.length} neste
          bloco. Clipe que não carregar pode ter sido removido do YouTube —
          escolha outro e avise a rádio.
        </p>
      )}
      {tocando && (
        <button
          onClick={() => setTocando(null)}
          className="mt-4 flex items-center gap-1 text-sm text-white/50 hover:text-white"
        >
          <X className="h-4 w-4" /> Fechar clipe sem voltar pra rádio
        </button>
      )}
    </section>
  );
}
