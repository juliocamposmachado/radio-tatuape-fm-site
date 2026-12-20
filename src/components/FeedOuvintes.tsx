import { useCallback, useEffect, useState } from 'react';

/**
 * Feed dos Ouvintes (prototipo, 2026-12-20): banco de texto
 * descentralizado do Julio. Cada ouvinte escreve no proprio perfil;
 * o feed e montado na leitura, misturando os perfis por tempo.
 * Comunidades sao ponteiros no indice. Dados reais da VM via
 * /api/musinho/feed; sem dados, a secao nao aparece.
 */

const API = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho/feed';

type Post = { id: string; autor: string; texto: string; ts: number; comunidade: string };

const ROTULOS: Record<string, string> = {
  '': 'Feed geral',
  'rock-classico': 'Rock Clássico',
  'anos-80': 'Anos 80',
  'hard-rock': 'Hard Rock',
  pedidos: 'Pedidos',
};

export default function FeedOuvintes() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [comunidades, setComunidades] = useState<string[]>([]);
  const [filtro, setFiltro] = useState('');
  const [nome, setNome] = useState('');
  const [texto, setTexto] = useState('');
  const [comunidade, setComunidade] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);

  const buscar = useCallback(async () => {
    try {
      const r = await fetch(filtro ? `${API}?comunidade=${filtro}` : API);
      if (!r.ok) return;
      const j = await r.json();
      setPosts(j.posts ?? []);
      setComunidades(j.comunidades ?? []);
    } catch {
      /* feed fora do ar: secao some sem quebrar a pagina */
    }
  }, [filtro]);

  useEffect(() => {
    buscar();
    const t = setInterval(buscar, 30000);
    return () => clearInterval(t);
  }, [buscar]);

  const publicar = async () => {
    if (enviando) return;
    setEnviando(true);
    setAviso('');
    try {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, texto, comunidade }),
      });
      const j = await r.json();
      if (j.ok) {
        setTexto('');
        setAviso('Post publicado! 🎸');
        buscar();
      } else {
        setAviso(j.erro ?? 'Nao consegui publicar agora.');
      }
    } catch {
      setAviso('Feed fora do ar agora. Tenta de novo em instantes.');
    } finally {
      setEnviando(false);
    }
  };

  if (!posts) return null;
  const hora = (ts: number) =>
    new Date(ts * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h2 className="text-2xl font-bold text-white">📻 Feed dos Ouvintes</h2>
      <p className="mt-1 text-sm text-zinc-400">
        Escreve o que você está ouvindo. Cada post fica guardado no seu perfil e o feed mistura todo mundo
        na hora — banco de texto descentralizado, criado pelo Julio Cesar Campos Machado.
      </p>

      <div className="mt-4 flex flex-wrap gap-2">
        {['', ...comunidades].map((c) => (
          <button
            key={c || 'geral'}
            onClick={() => setFiltro(c)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${
              filtro === c ? 'bg-sky-500 text-white' : 'bg-white/10 text-zinc-300'
            }`}
          >
            {ROTULOS[c] ?? c}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-5">
        <div className="rounded-xl border border-white/10 bg-white/5 p-4 lg:col-span-2">
          <h3 className="font-semibold text-white">Publicar no feed</h3>
          <input
            value={nome}
            onChange={(e) => setNome(e.target.value)}
            placeholder="Seu nome ou apelido"
            maxLength={30}
            className="mt-3 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
          />
          <textarea
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="O que você está ouvindo agora?"
            maxLength={280}
            rows={3}
            className="mt-2 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500"
          />
          <div className="mt-2 flex items-center gap-2">
            <select
              value={comunidade}
              onChange={(e) => setComunidade(e.target.value)}
              className="rounded-lg bg-black/40 px-2 py-2 text-sm text-white"
            >
              <option value="">Feed geral</option>
              {comunidades.map((c) => (
                <option key={c} value={c}>
                  {ROTULOS[c] ?? c}
                </option>
              ))}
            </select>
            <button
              onClick={publicar}
              disabled={enviando || !nome.trim() || !texto.trim()}
              className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {enviando ? 'Publicando…' : 'Publicar'}
            </button>
          </div>
          {aviso && <p className="mt-2 text-xs text-amber-300">{aviso}</p>}
          <p className="mt-2 text-[11px] text-zinc-500">
            Feed público: não escreve dados pessoais. Sem links, com respeito — o Musinho modera.
          </p>
        </div>

        <div className="space-y-2 lg:col-span-3">
          {posts.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-zinc-400">
              Nenhum post aqui ainda. Seja o primeiro!
            </p>
          )}
          {posts.map((p) => (
            <article key={p.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-white">{p.autor}</span>
                <span className="text-[11px] text-zinc-500">
                  {hora(p.ts)}
                  {p.comunidade ? ` · ${ROTULOS[p.comunidade] ?? p.comunidade}` : ''}
                </span>
              </div>
              <p className="mt-1 text-sm text-zinc-200">{p.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
