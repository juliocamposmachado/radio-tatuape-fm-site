import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Copy,
  Disc3,
  Heart,
  ListMusic,
  Megaphone,
  Music2,
  Radio,
  Search,
} from 'lucide-react';
import { JUKEBOX_API_URL } from '@/data/site';
import SeloSentinela from './SeloSentinela';

const INPUT_CLASS =
  'w-full rounded-xl border border-white/10 bg-rock-black/60 px-4 py-3 text-white placeholder:text-white/30 outline-none transition focus:border-rock-red/60';

type Tier = 'musica' | 'correio' | 'propaganda' | 'bloco';

const TIERS: Array<{ key: Tier; label: string; preco: string; icon: typeof Music2; desc: string }> = [
  { key: 'musica', label: 'Música', preco: 'R$ 1', icon: Music2, desc: 'Sua música entra na programação, anunciada pelo DJ Muse. (rock)' },
  { key: 'correio', label: 'Correio Romântico', preco: 'R$ 5', icon: Heart, desc: 'Música + dedicatória lida no ar antes dela tocar. (rock)' },
  { key: 'bloco', label: 'Bloco 10 músicas', preco: 'R$ 10', icon: ListMusic, desc: 'O que não é rock só entra em bloco: 10 músicas da mesma categoria, meia hora.' },
  { key: 'propaganda', label: 'Propaganda 30s', preco: 'R$ 25', icon: Megaphone, desc: 'Seu recado comercial lido pelo DJ Muse (passa por aprovação).' },
];

const FAIXAS_BLOCO = 10;

interface Track {
  id: number;
  artist: string;
  title: string;
  duration: number;
  blocks: string[];
  categoria?: string;
  rock?: boolean;
  entra_agora: boolean;
  proximo_bloco_nome: string;
  quando: number | null;
}

interface Order {
  id: string;
  tier: Tier;
  nome: string;
  artist: string;
  title: string;
  amount: number;
  status: string;
  scheduled_block_name: string;
  estimativa_min: number | null;
  qr_code: string;
  qr_code_base64: string;
  mock: boolean;
  entra_agora?: boolean;
  categoria?: string;
  faixas?: Array<{ id: number; artist: string; title: string }>;
  faixas_tocadas?: number;
}

interface QueueItem {
  id: string;
  artist: string;
  title: string;
  tier: Tier;
  nome: string;
  status: string;
  scheduled_block_name: string;
  estimativa_min: number | null;
  categoria?: string;
  faixas_total?: number;
  faixas_tocadas?: number;
}

interface NowPlayingOrder {
  id: string;
  nome: string;
  artist: string;
  title: string;
  tier: Tier;
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const resp = await fetch(`${JUKEBOX_API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
  const data = (await resp.json().catch(() => ({}))) as T & { erro?: string };
  if (!resp.ok) throw new Error(data.erro || `Erro ${resp.status}`);
  return data;
}

function fmtDur(seg: number) {
  const m = Math.floor(seg / 60);
  const s = seg % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Jukebox() {
  const [tier, setTier] = useState<Tier>('musica');
  const [busca, setBusca] = useState('');
  const [resultados, setResultados] = useState<Track[]>([]);
  const [buscando, setBuscando] = useState(false);
  const [track, setTrack] = useState<Track | null>(null);
  const [nome, setNome] = useState('');
  const [destinatario, setDestinatario] = useState('');
  const [dedicatoria, setDedicatoria] = useState('');
  const [anuncio, setAnuncio] = useState('');
  const [email, setEmail] = useState('');
  const [order, setOrder] = useState<Order | null>(null);
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [fila, setFila] = useState<QueueItem[]>([]);
  const [totalFila, setTotalFila] = useState(0);
  const [tocandoPedido, setTocandoPedido] = useState<NowPlayingOrder | null>(null);
  const [apiOnline, setApiOnline] = useState<boolean | null>(null);
  const buscaTimer = useRef<number | undefined>(undefined);
  // Catálogo navegável por categoria (blocos da grade)
  const [catBloco, setCatBloco] = useState('');
  const [catTracks, setCatTracks] = useState<Track[]>([]);
  const [catTotal, setCatTotal] = useState(0);
  const [catOffset, setCatOffset] = useState(0);
  const [catLoading, setCatLoading] = useState(false);
  const [categorias, setCategorias] = useState<Record<string, number>>({});
  const [blocoNomes, setBlocoNomes] = useState<Record<string, string>>({});
  const [blocoAtual, setBlocoAtual] = useState('');
  // Bloco de 10 (nao-rock): selecao + filtro por genero
  const [blocoTracks, setBlocoTracks] = useState<Track[]>([]);
  const [catGenero, setCatGenero] = useState('');
  const [generos, setGeneros] = useState<Record<string, number>>({});
  const [sorteando, setSorteando] = useState(false);
  const CAT_PAGE = 50;
  const CAT_ORDER = ['10h', '14h', '18h', '06h', '22h', '02h'];
  const GENERO_ORDER = ['Sertanejo', 'Pop', 'New Wave / Synthpop', 'Revisar'];
  const blocoCategoria = blocoTracks[0]?.categoria || '';

  const carregarFila = useCallback(async () => {
    try {
      const data = await api<{ queue: QueueItem[]; total_pedidos: number; tocando_agora: NowPlayingOrder | null }>('/queue');
      setFila(data.queue);
      setTotalFila(data.total_pedidos);
      setTocandoPedido(data.tocando_agora);
      setApiOnline(true);
    } catch {
      setApiOnline(false);
    }
  }, []);

  useEffect(() => {
    carregarFila();
    const t = window.setInterval(carregarFila, 15000);
    return () => window.clearInterval(t);
  }, [carregarFila]);

  const carregarCatalogo = useCallback(
    async (bloco: string, offset: number, append: boolean, genero = '') => {
      setCatLoading(true);
      try {
        const params = new URLSearchParams({
          offset: String(offset),
          limit: String(CAT_PAGE),
        });
        if (bloco) params.set('bloco', bloco);
        if (genero) params.set('categoria', genero);
        const data = await api<{
          tracks: Track[];
          total: number;
          categorias: Record<string, number>;
          bloco_nomes: Record<string, string>;
          bloco_atual: string;
          generos?: Record<string, number>;
        }>(`/catalog?${params.toString()}`);
        // Resposta parcial do catálogo não pode derrubar a página:
        // campo ausente vira padrão seguro em vez de undefined.
        const tracks = Array.isArray(data.tracks) ? data.tracks : [];
        setCatTracks((prev) => (append ? [...prev, ...tracks] : tracks));
        setCatTotal(typeof data.total === 'number' ? data.total : tracks.length);
        setCatOffset(offset + tracks.length);
        setCategorias(data.categorias || {});
        setBlocoNomes(data.bloco_nomes || {});
        setBlocoAtual(data.bloco_atual || '');
        if (data.generos) setGeneros(data.generos);
      } catch {
        if (!append) setCatTracks([]);
      } finally {
        setCatLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (apiOnline === true) carregarCatalogo(catBloco, 0, false, catGenero);
  }, [apiOnline, catBloco, catGenero, carregarCatalogo]);

  function toggleBloco(t: Track) {
    setTier('bloco');
    setErro('');
    setBlocoTracks((prev) => {
      if (prev.some((x) => x.id === t.id)) return prev.filter((x) => x.id !== t.id);
      if (prev.length > 0 && (prev[0].categoria || '') !== (t.categoria || '')) {
        setErro(`Seu bloco é de ${prev[0].categoria}. Limpe o bloco para trocar de categoria.`);
        return prev;
      }
      if (prev.length >= FAIXAS_BLOCO) {
        setErro(`Bloco completo: ${FAIXAS_BLOCO} músicas. Remova uma para trocar.`);
        return prev;
      }
      return [...prev, t];
    });
  }

  async function sortearBloco(categoria: string) {
    if (!categoria || sorteando) return;
    setSorteando(true);
    setErro('');
    try {
      const data = await api<{ tracks: Track[] }>(
        `/catalog?categoria=${encodeURIComponent(categoria)}&limit=200`
      );
      const pool = [...data.tracks];
      for (let i = pool.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [pool[i], pool[j]] = [pool[j], pool[i]];
      }
      setTier('bloco');
      setBlocoTracks(pool.slice(0, FAIXAS_BLOCO));
    } catch {
      setErro('Não consegui sortear agora. Escolha as músicas no catálogo.');
    } finally {
      setSorteando(false);
    }
  }

  function escolherDoCatalogo(t: Track) {
    if (t.rock === false) {
      toggleBloco(t);
      return;
    }
    setTrack(t);
    if (tier === 'propaganda' || tier === 'bloco') setTier('musica');
    document.getElementById('jukebox')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  useEffect(() => {
    window.clearTimeout(buscaTimer.current);
    if (busca.trim().length < 2) {
      setResultados([]);
      return;
    }
    buscaTimer.current = window.setTimeout(async () => {
      setBuscando(true);
      try {
        const data = await api<{ tracks: Track[] }>(`/catalog?q=${encodeURIComponent(busca)}`);
        setResultados(data.tracks);
      } catch {
        setResultados([]);
      } finally {
        setBuscando(false);
      }
    }, 350);
  }, [busca]);

  // Acompanha o pedido (pagamento -> fila -> tocou)
  useEffect(() => {
    if (!order || ['tocou', 'recusado', 'reembolsado', 'expirado'].includes(order.status)) return;
    const t = window.setInterval(async () => {
      try {
        const data = await api<Order>(`/orders/${order.id}`);
        setOrder(data);
        if (data.status === 'tocou') carregarFila();
      } catch {
        /* mantem o ultimo estado */
      }
    }, 5000);
    return () => window.clearInterval(t);
  }, [order?.id, order?.status, carregarFila]);

  const podePedir =
    tier === 'propaganda'
      ? anuncio.trim().length >= 10
      : tier === 'bloco'
        ? blocoTracks.length === FAIXAS_BLOCO
        : Boolean(track) && track?.rock !== false && (tier === 'musica' || dedicatoria.trim().length > 0);

  async function pedir() {
    if (!podePedir || enviando) return;
    setEnviando(true);
    setErro('');
    try {
      const data = await api<Order>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          tier,
          track_id: tier === 'bloco' ? undefined : track?.id,
          track_ids: tier === 'bloco' ? blocoTracks.map((t) => t.id) : undefined,
          nome: nome.trim(),
          destinatario: destinatario.trim(),
          dedicatoria: dedicatoria.trim(),
          texto_anuncio: anuncio.trim(),
          email: email.trim(),
        }),
      });
      setOrder(data);
      carregarFila();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível criar o pedido.');
    } finally {
      setEnviando(false);
    }
  }

  function copiarPix() {
    if (!order?.qr_code) return;
    navigator.clipboard?.writeText(order.qr_code).then(() => {
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    });
  }

  function novoPedido() {
    setOrder(null);
    setTrack(null);
    setBlocoTracks([]);
    setBusca('');
    setDedicatoria('');
    setAnuncio('');
    setErro('');
  }

  const statusTexto: Record<string, string> = {
    aguardando_pagamento: 'Aguardando o Pix… assim que confirmar, sua música entra na fila.',
    pago: 'Pagamento confirmado! Sua música está agendada para o próximo bloco compatível.',
    na_fila: 'Pagamento confirmado! Sua música já está na fila da programação.',
    aguardando_revisao: 'Pagamento confirmado! Seu texto está em revisão e já já entra no ar.',
    tocou: 'Tocou! Obrigado por influenciar a programação da Tatuapé FM. 🎸',
    recusado: 'O pagamento não foi confirmado. Nenhum valor foi cobrado.',
    reembolsado: 'Pedido reembolsado automaticamente. Qualquer dúvida, chama no WhatsApp da rádio.',
    expirado: 'O Pix expirou sem pagamento. É só pedir de novo quando quiser.',
  };

  return (
    <section id="jukebox" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="mb-8 text-center">
          <p className="section-eyebrow">Programação do ouvinte</p>
          <h2 className="section-title mt-2">JUKEBOX — PEÇA SUA MÚSICA</h2>
          <p className="mx-auto mt-3 max-w-2xl font-condensed text-base text-white/50">
            Por <span className="text-rock-gold">R$ 1 no Pix</span> você escolhe a próxima música,
            anunciada pelo DJ Muse. A música toca dentro da programação: se não couber neste
            bloco, entra no próximo compatível — e a gente te avisa antes de você pagar.
            <span className="mt-1 block text-white/60">
              Rock vende avulso. O que não é rock (sertanejo, pop…) só entra em{' '}
              <span className="text-rock-gold">bloco de 10 músicas — 30 min, R$ 10</span>.
            </span>
          </p>
        </div>

        {tocandoPedido && (
          <div className="mx-auto mb-6 flex max-w-2xl items-center justify-center gap-2 rounded-full border border-rock-gold/40 bg-rock-gold/10 px-4 py-2 text-center">
            <Radio className="h-4 w-4 shrink-0 text-rock-gold" />
            <p className="font-condensed text-sm text-white/85">
              Tocando agora: pedido de <span className="font-semibold text-rock-gold">{tocandoPedido.nome}</span>
              {tocandoPedido.title ? ` — ${tocandoPedido.artist} · ${tocandoPedido.title}` : ''}
            </p>
          </div>
        )}

        {apiOnline !== true ? (
          <div className="card-rock mx-auto max-w-2xl p-6 text-center">
            <Disc3 className="mx-auto h-8 w-8 text-rock-gold" />
            <p className="mt-3 font-condensed text-white/70">
              A Jukebox está em preparação e abre já já. Enquanto isso, peça sua música
              de graça pelo WhatsApp da rádio aqui embaixo. 🎧
            </p>
          </div>
        ) : (
          <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[1.4fr_1fr]">
            {/* Pedido */}
            <div className="card-rock p-6">
              {!order ? (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {TIERS.map((t) => (
                      <button
                        key={t.key}
                        onClick={() => setTier(t.key)}
                        className={`rounded-xl border p-3 text-left transition ${
                          tier === t.key
                            ? 'border-rock-red/70 bg-rock-red/10'
                            : 'border-white/10 bg-rock-black/40 hover:border-white/25'
                        }`}
                      >
                        <t.icon className="h-5 w-5 text-rock-gold" />
                        <p className="mt-2 font-condensed text-sm font-semibold uppercase tracking-wider text-white">
                          {t.label}
                        </p>
                        <p className="font-display text-xl text-rock-gold">{t.preco}</p>
                        <p className="mt-1 text-xs text-white/50">{t.desc}</p>
                      </button>
                    ))}
                  </div>

                  {tier !== 'propaganda' && tier !== 'bloco' && (
                    <div className="mt-5">
                      <label className="font-condensed text-sm uppercase tracking-wider text-white/60">
                        Busque sua música
                      </label>
                      <div className="relative mt-2">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/30" />
                        <input
                          value={busca}
                          onChange={(e) => setBusca(e.target.value)}
                          placeholder="Artista ou nome da música…"
                          className={`${INPUT_CLASS} pl-9`}
                        />
                      </div>
                      {buscando && <p className="mt-2 text-sm text-white/40">Buscando no acervo…</p>}
                      {resultados.length > 0 && (
                        <ul className="mt-2 max-h-64 space-y-1 overflow-y-auto">
                          {resultados.map((t) => (
                            <li key={t.id}>
                              <button
                                onClick={() => (t.rock === false ? toggleBloco(t) : setTrack(t))}
                                className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2 text-left transition ${
                                  track?.id === t.id || blocoTracks.some((x) => x.id === t.id)
                                    ? 'bg-rock-red/15 ring-1 ring-rock-red/50'
                                    : 'hover:bg-white/5'
                                }`}
                              >
                                <span className="min-w-0">
                                  <span className="block truncate font-condensed text-white">
                                    {t.artist} — {t.title}
                                  </span>
                                  <span className="block text-xs text-white/40">
                                    {fmtDur(t.duration)} ·{' '}
                                    {t.rock === false
                                      ? `${t.categoria || 'Bloco'} · só em bloco de ${FAIXAS_BLOCO}`
                                      : t.entra_agora
                                        ? 'entra neste bloco'
                                        : `bloco ${t.proximo_bloco_nome}`}
                                  </span>
                                </span>
                                {t.rock === false ? (
                                  <span className="shrink-0 rounded-full bg-rock-gold/20 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-gold">
                                    {blocoTracks.some((x) => x.id === t.id) ? 'no bloco ✓' : '+ bloco'}
                                  </span>
                                ) : t.entra_agora ? (
                                  <span className="shrink-0 rounded-full bg-rock-red/20 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-red">
                                    agora
                                  </span>
                                ) : (
                                  <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-white/60">
                                    {t.proximo_bloco_nome}
                                  </span>
                                )}
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                      {track && (
                        <p className="mt-2 text-sm text-white/60">
                          Escolhida: <span className="text-white">{track.artist} — {track.title}</span>
                          {track.entra_agora
                            ? ' · entra na fila deste bloco.'
                            : ` · entra no bloco ${track.proximo_bloco_nome} (avisamos antes de cobrar).`}
                        </p>
                      )}
                    </div>
                  )}

                  {tier === 'bloco' && (
                    <div className="mt-5 rounded-xl border border-rock-gold/30 bg-rock-gold/5 p-4">
                      <p className="font-condensed text-sm uppercase tracking-wider text-rock-gold">
                        Seu bloco {blocoCategoria ? `de ${blocoCategoria}` : ''}: {blocoTracks.length}/{FAIXAS_BLOCO} músicas — R$ 10
                      </p>
                      <p className="mt-1 text-xs text-white/50">
                        O que não é rock só entra em bloco: 10 músicas da mesma categoria,
                        meia hora seguida, anunciada pelo DJ Muse. Escolha no catálogo abaixo
                        (botão “+ bloco”) ou sorteie.
                      </p>
                      <div className="mt-3 flex flex-wrap gap-2">
                        {GENERO_ORDER.filter((g) => (generos[g] || 0) >= FAIXAS_BLOCO).map((g) => (
                          <button
                            key={g}
                            onClick={() => sortearBloco(g)}
                            disabled={sorteando}
                            className="rounded-full border border-rock-gold/40 px-3 py-1.5 font-condensed text-sm text-rock-gold transition hover:bg-rock-gold/10 disabled:opacity-50"
                          >
                            {sorteando ? 'Sorteando…' : `Sortear 10 de ${g}`}
                          </button>
                        ))}
                        {blocoTracks.length > 0 && (
                          <button
                            onClick={() => setBlocoTracks([])}
                            className="rounded-full border border-white/20 px-3 py-1.5 font-condensed text-sm text-white/70 transition hover:border-white/40"
                          >
                            Limpar bloco
                          </button>
                        )}
                      </div>
                      {blocoTracks.length > 0 && (
                        <ol className="mt-3 space-y-1">
                          {blocoTracks.map((t, i) => (
                            <li key={t.id} className="flex items-center justify-between gap-3 rounded-lg bg-rock-black/40 px-3 py-1.5">
                              <span className="min-w-0 truncate font-condensed text-sm text-white">
                                {i + 1}. {t.artist} — {t.title}
                              </span>
                              <button
                                onClick={() => toggleBloco(t)}
                                className="shrink-0 font-condensed text-xs uppercase tracking-wider text-rock-red hover:text-white"
                              >
                                tirar
                              </button>
                            </li>
                          ))}
                        </ol>
                      )}
                      <p className="mt-2 text-xs text-white/40">
                        {blocoTracks.length === FAIXAS_BLOCO
                          ? 'Bloco completo! É só gerar o Pix aqui embaixo.'
                          : `Faltam ${FAIXAS_BLOCO - blocoTracks.length} músicas para fechar o bloco.`}
                        {blocoCategoria === 'Sertanejo' ? ' Sertanejo entra no bloco Manhã DJ Muse (06h).' : ''}
                      </p>
                    </div>
                  )}

                  {tier === 'correio' && (
                    <div className="mt-5 space-y-3">
                      <input
                        value={destinatario}
                        onChange={(e) => setDestinatario(e.target.value.slice(0, 30))}
                        placeholder="Para quem é a dedicatória? (opcional)"
                        className={INPUT_CLASS}
                      />
                      <div>
                        <textarea
                          value={dedicatoria}
                          onChange={(e) => setDedicatoria(e.target.value.slice(0, 140))}
                          placeholder="Sua mensagem, lida pelo DJ Muse antes da música…"
                          rows={3}
                          className={INPUT_CLASS}
                        />
                        <p className="mt-1 text-right text-xs text-white/30">{dedicatoria.length}/140</p>
                      </div>
                    </div>
                  )}

                  {tier === 'propaganda' && (
                    <div className="mt-5">
                      <textarea
                        value={anuncio}
                        onChange={(e) => setAnuncio(e.target.value.slice(0, 280))}
                        placeholder="Texto da propaganda (até 30 segundos de leitura)…"
                        rows={4}
                        className={INPUT_CLASS}
                      />
                      <p className="mt-1 text-right text-xs text-white/30">{anuncio.length}/280</p>
                      <p className="text-xs text-white/40">
                        Propagandas passam pela aprovação da rádio antes de ir ao ar.
                        Se não for aprovada, o valor é reembolsado automaticamente.
                      </p>
                    </div>
                  )}

                  <div className="mt-5 grid gap-3 sm:grid-cols-2">
                    <input
                      value={nome}
                      onChange={(e) => setNome(e.target.value.slice(0, 30))}
                      placeholder="Seu nome ou apelido (opcional)"
                      className={INPUT_CLASS}
                    />
                    <input
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Seu e-mail (opcional, p/ o Pix)"
                      className={INPUT_CLASS}
                    />
                  </div>
                  <p className="mt-2 text-xs text-white/40">
                    Seu nome é anunciado no ar: “{nome.trim() || 'um ouvinte'} pediu e contribuiu!”.
                  </p>

                  {erro && <p className="mt-3 text-sm text-rock-red">{erro}</p>}

                  <button
                    onClick={pedir}
                    disabled={!podePedir || enviando}
                    className="mt-5 w-full rounded-full bg-rock-red px-6 py-3 font-condensed text-base font-semibold uppercase tracking-wider text-white shadow-glow transition hover:bg-rock-red-bright disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    {enviando ? 'Gerando seu Pix…' : `Pedir agora — ${TIERS.find((t) => t.key === tier)?.preco}`}
                  </button>
                  <p className="mt-3 text-xs leading-relaxed text-white/40">
                    Regras rápidas: só músicas do acervo da rádio; rock vende avulso e o
                    resto só em bloco de 10; máximo 3 pedidos por hora por ouvinte; a mesma
                    música só volta depois de 2h; um bloco por categoria por dia. Se o seu
                    pedido não tocar em 24h, o Pix é reembolsado automaticamente.
                  </p>
                </>
              ) : (
                <div className="text-center">
                  <p className="font-condensed text-lg text-white">
                    {order.tier === 'propaganda'
                      ? 'Propaganda 30s'
                      : order.tier === 'bloco'
                        ? `Bloco ${order.categoria || ''} — ${FAIXAS_BLOCO} músicas`
                        : `${order.artist} — ${order.title}`}
                  </p>
                  {order.tier === 'bloco' && order.faixas && order.faixas.length > 0 && (
                    <ol className="mx-auto mt-2 max-w-md space-y-0.5 text-left">
                      {order.faixas.map((f, i) => (
                        <li key={f.id} className="truncate font-condensed text-sm text-white/60">
                          {i + 1}. {f.artist} — {f.title}
                          {i < (order.faixas_tocadas || 0) ? ' ✓' : ''}
                        </li>
                      ))}
                    </ol>
                  )}
                  <p className="mt-1 font-condensed text-sm text-white/60">
                    {statusTexto[order.status] || order.status}
                  </p>
                  {order.estimativa_min != null && ['pago', 'na_fila'].includes(order.status) && (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-rock-gold/15 px-3 py-1 font-condensed text-sm text-rock-gold">
                      <Clock className="h-4 w-4" />
                      Sua música entra em ~{order.estimativa_min} min (estimativa)
                      {order.scheduled_block_name ? ` · bloco ${order.scheduled_block_name}` : ''}
                    </p>
                  )}
                  {order.status === 'aguardando_pagamento' && (
                    <>
                      {order.qr_code_base64 && (
                        <img
                          src={`data:image/png;base64,${order.qr_code_base64}`}
                          alt="QR Code Pix"
                          className="mx-auto mt-4 h-52 w-52 rounded-xl bg-white p-2"
                        />
                      )}
                      <p className="mt-3 font-display text-2xl text-rock-gold">
                        R$ {order.amount.toFixed(2).replace('.', ',')}
                      </p>
                      <button
                        onClick={copiarPix}
                        className="mt-2 inline-flex items-center gap-2 rounded-full border border-white/20 px-4 py-2 font-condensed text-sm text-white transition hover:border-rock-gold/60"
                      >
                        {copiado ? <Check className="h-4 w-4 text-rock-gold" /> : <Copy className="h-4 w-4" />}
                        {copiado ? 'Copiado!' : 'Copiar código Pix'}
                      </button>
                      <p className="mt-2 text-xs text-white/40">
                        Pague em até 30 minutos. A confirmação é automática.
                      </p>
                      {order.mock && (
                        <p className="mt-2 rounded-lg bg-rock-gold/10 px-3 py-2 text-xs text-rock-gold">
                          Modo de teste: nenhum valor real é cobrado.
                        </p>
                      )}
                    </>
                  )}
                  {['tocou', 'recusado', 'reembolsado', 'expirado'].includes(order.status) && (
                    <button
                      onClick={novoPedido}
                      className="mt-4 rounded-full bg-rock-red px-6 py-2.5 font-condensed text-sm font-semibold uppercase tracking-wider text-white transition hover:bg-rock-red-bright"
                    >
                      Pedir outra música
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Fila pública */}
            <div className="card-rock p-6">
              <div className="flex items-center gap-2">
                <ListMusic className="h-5 w-5 text-rock-gold" />
                <h3 className="font-condensed text-lg font-semibold uppercase tracking-wider text-white">
                  Fila dos ouvintes
                </h3>
              </div>
              <p className="mt-1 font-condensed text-sm text-white/50">
                {totalFila === 0
                  ? 'Nenhum pedido na fila agora — a sua música pode ser a próxima!'
                  : `${totalFila} ${totalFila === 1 ? 'pedido' : 'pedidos'} na fila`}
              </p>
              <ul className="mt-4 space-y-2">
                {fila.map((item) => (
                  <li
                    key={item.id}
                    className={`rounded-lg px-3 py-2 ${order?.id === item.id ? 'bg-rock-red/10 ring-1 ring-rock-red/40' : 'bg-rock-black/40'}`}
                  >
                    <p className="truncate font-condensed text-white">
                      {item.tier === 'propaganda'
                        ? 'Propaganda'
                        : item.tier === 'bloco'
                          ? `Bloco ${item.categoria || ''} (${item.faixas_tocadas || 0}/${item.faixas_total || FAIXAS_BLOCO})`
                          : `${item.artist} — ${item.title}`}
                    </p>
                    <p className="text-xs text-white/45">
                      pedido de {item.nome}
                      {item.estimativa_min != null ? ` · entra em ~${item.estimativa_min} min` : ''}
                      {item.scheduled_block_name ? ` · ${item.scheduled_block_name}` : ''}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-4 text-xs leading-relaxed text-white/40">
                Os tempos são estimativas: a programação ao vivo manda no ritmo.
                Quando a música do ouvinte entra, o DJ Muse anuncia quem pediu. 🎙️
              </p>
            </div>
          </div>
        )}

        <div className="mx-auto mt-6 max-w-2xl">
          <SeloSentinela compacto />
        </div>

        {apiOnline === true && (
          <div className="card-rock mx-auto mt-6 max-w-5xl p-6">
            <div className="flex flex-wrap items-center gap-2">
              <Disc3 className="h-5 w-5 text-rock-gold" />
              <h3 className="font-condensed text-lg font-semibold uppercase tracking-wider text-white">
                Músicas disponíveis
              </h3>
              <span className="font-condensed text-sm text-white/45">
                {catTotal.toLocaleString('pt-BR')} no acervo — toque numa música para pedir
              </span>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              <button
                onClick={() => {
                  setCatBloco('');
                  setCatGenero('');
                }}
                className={`rounded-full px-3 py-1.5 font-condensed text-sm uppercase tracking-wider transition ${
                  catBloco === '' && catGenero === ''
                    ? 'bg-rock-red text-white'
                    : 'bg-white/10 text-white/70 hover:bg-white/20'
                }`}
              >
                Todas
              </button>
              {CAT_ORDER.filter((b) => categorias[b]).map((b) => (
                <button
                  key={b}
                  onClick={() => {
                    setCatBloco(b);
                    setCatGenero('');
                  }}
                  className={`rounded-full px-3 py-1.5 font-condensed text-sm uppercase tracking-wider transition ${
                    catBloco === b && catGenero === ''
                      ? 'bg-rock-red text-white'
                      : 'bg-white/10 text-white/70 hover:bg-white/20'
                  }`}
                >
                  {blocoNomes[b] || b}
                  {b === blocoAtual ? ' · no ar' : ''} ({categorias[b].toLocaleString('pt-BR')})
                </button>
              ))}
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="font-condensed text-sm uppercase tracking-wider text-rock-gold">
                Categorias em bloco (10 músicas · R$ 10):
              </span>
              {GENERO_ORDER.filter((g) => generos[g]).map((g) => (
                <button
                  key={g}
                  onClick={() => {
                    setCatGenero(g);
                    setCatBloco('');
                  }}
                  className={`rounded-full px-3 py-1.5 font-condensed text-sm uppercase tracking-wider transition ${
                    catGenero === g
                      ? 'bg-rock-gold text-rock-black'
                      : 'bg-rock-gold/15 text-rock-gold hover:bg-rock-gold/25'
                  }`}
                >
                  {g} ({generos[g].toLocaleString('pt-BR')})
                </button>
              ))}
            </div>
            {catGenero && (
              <p className="mt-2 text-sm text-rock-gold/90">
                {catGenero} só em bloco: 10 músicas, 30 min, R$ 10 — toque em “+ bloco” para montar o seu.
                {catGenero === 'Sertanejo' ? ' Entra no bloco Manhã DJ Muse (06h).' : ''}
              </p>
            )}

            <ul className="mt-4 divide-y divide-white/5">
              {catTracks.map((t) => (
                <li key={t.id}>
                  <button
                    onClick={() => escolherDoCatalogo(t)}
                    className={`flex h-[52px] w-full items-center justify-between gap-3 px-2 text-left transition ${
                      track?.id === t.id || blocoTracks.some((x) => x.id === t.id)
                        ? 'bg-rock-red/15'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-condensed text-white">
                        {t.artist ? `${t.artist} — ` : ''}
                        {t.title}
                      </span>
                      <span className="block truncate text-xs text-white/40">
                        {fmtDur(t.duration)} ·{' '}
                        {t.rock === false
                          ? `${t.categoria || 'Bloco'} · só em bloco de ${FAIXAS_BLOCO} (R$ 10)`
                          : t.entra_agora
                            ? 'entra neste bloco'
                            : `próximo bloco: ${t.proximo_bloco_nome}`}
                      </span>
                    </span>
                    {t.rock === false ? (
                      <span className="shrink-0 rounded-full bg-rock-gold/20 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-gold">
                        {blocoTracks.some((x) => x.id === t.id) ? 'no bloco ✓' : '+ bloco'}
                      </span>
                    ) : t.entra_agora ? (
                      <span className="shrink-0 rounded-full bg-rock-red/20 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-rock-red">
                        agora
                      </span>
                    ) : (
                      <span className="shrink-0 rounded-full bg-white/10 px-2 py-0.5 font-condensed text-xs uppercase tracking-wider text-white/60">
                        pedir
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>

            {catLoading && <p className="mt-3 text-sm text-white/40">Carregando o acervo…</p>}
            {!catLoading && catTracks.length === 0 && (
              <p className="mt-3 text-sm text-white/40">Nenhuma música nesta categoria agora.</p>
            )}
            {catOffset < catTotal && (
              <button
                onClick={() => carregarCatalogo(catBloco, catOffset, true, catGenero)}
                disabled={catLoading}
                className="mt-4 rounded-full border border-white/20 px-5 py-2 font-condensed text-sm uppercase tracking-wider text-white transition hover:border-rock-gold/60 disabled:opacity-50"
              >
                Carregar mais ({catOffset.toLocaleString('pt-BR')} de {catTotal.toLocaleString('pt-BR')})
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
