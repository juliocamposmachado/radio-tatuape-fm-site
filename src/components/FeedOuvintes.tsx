import { useCallback, useEffect, useState } from 'react';

/**
 * Feed dos Ouvintes + banco de usuarios (prototipo, 2026-12-20).
 * Banco de texto descentralizado do Julio: cada ouvinte tem um ID
 * (usr-...) guardado no aparelho; posts e conversas ficam no perfil
 * dele na VM e o historico e puxado pelo ID. Login sem senha: ID +
 * codigo de recuperacao (anotado pelo ouvinte) para outro aparelho.
 */

const BASE = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho';
const CHAVE_USUARIO = 'tatuape-usuario-v1';

type Post = { id: string; autor: string; texto: string; ts: number; comunidade: string; usuario_id?: string };
type Usuario = { id: string; apelido: string };
type Conversa = { id: string; titulo: string; criado_em: number };
type Mensagem = { de: string; texto: string; ts: number };

const ROTULOS: Record<string, string> = {
  '': 'Feed geral',
  'rock-classico': 'Rock Clássico',
  'anos-80': 'Anos 80',
  'hard-rock': 'Hard Rock',
  pedidos: 'Pedidos',
};

function lerUsuario(): Usuario | null {
  try {
    const raw = localStorage.getItem(CHAVE_USUARIO);
    return raw ? (JSON.parse(raw) as Usuario) : null;
  } catch {
    return null;
  }
}

export default function FeedOuvintes() {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [comunidades, setComunidades] = useState<string[]>([]);
  const [filtro, setFiltro] = useState('');
  const [usuario, setUsuario] = useState<Usuario | null>(() => lerUsuario());
  const [nome, setNome] = useState(() => lerUsuario()?.apelido ?? '');
  const [texto, setTexto] = useState('');
  const [comunidade, setComunidade] = useState('');
  const [aviso, setAviso] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [codigoNovo, setCodigoNovo] = useState('');
  const [recId, setRecId] = useState('');
  const [recCodigo, setRecCodigo] = useState('');
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [conversaAtiva, setConversaAtiva] = useState('');
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [novaMensagem, setNovaMensagem] = useState('');
  const [novoTitulo, setNovoTitulo] = useState('');

  const [todosPosts, setTodosPosts] = useState<Post[]>([]);
  const buscar = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/feed-estatico`);
      if (!r.ok) return;
      const j = await r.json();
      setTodosPosts(j.posts ?? []);
      setComunidades(j.comunidades ?? []);
    } catch {
      /* feed fora do ar: secao some sem quebrar a pagina */
    }
  }, []);

  useEffect(() => {
    setPosts(filtro ? todosPosts.filter((x) => x.comunidade === filtro) : todosPosts);
  }, [todosPosts, filtro]);

  const buscarConversas = useCallback(async (uid: string) => {
    try {
      const r = await fetch(`${BASE}/conversas?usuario_id=${uid}`);
      if (r.ok) setConversas((await r.json()).conversas ?? []);
    } catch { /* sem conversas ainda */ }
  }, []);

  const buscarMensagens = useCallback(async (uid: string, cid: string) => {
    try {
      const r = await fetch(`${BASE}/conversas/mensagens?usuario_id=${uid}&conversa_id=${cid}`);
      if (r.ok) setMensagens((await r.json()).mensagens ?? []);
    } catch { /* conversa vazia */ }
  }, []);

  useEffect(() => {
    buscar();
    const aoVoltar = () => { if (!document.hidden) buscar(); };
    document.addEventListener('visibilitychange', aoVoltar);
    return () => document.removeEventListener('visibilitychange', aoVoltar);
  }, [buscar]);

  useEffect(() => {
    if (usuario) buscarConversas(usuario.id);
  }, [usuario, buscarConversas]);

  const aguardandoMusinho = mensagens.length > 0 && mensagens[mensagens.length - 1].de === 'ouvinte';
  useEffect(() => {
    if (!usuario || !conversaAtiva || !aguardandoMusinho) return;
    const t = setInterval(() => buscarMensagens(usuario.id, conversaAtiva), 8000);
    return () => clearInterval(t);
  }, [usuario, conversaAtiva, aguardandoMusinho, buscarMensagens]);

  const guardarUsuario = (u: Usuario) => {
    try { localStorage.setItem(CHAVE_USUARIO, JSON.stringify(u)); } catch { /* segue em memoria */ }
    setUsuario(u);
    setNome(u.apelido);
  };

  const registrar = async () => {
    if (enviando || nome.trim().length < 2) return;
    setEnviando(true); setAviso('');
    try {
      const r = await fetch(`${BASE}/usuarios/registrar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apelido: nome.trim() }),
      });
      const j = await r.json();
      if (j.ok) {
        guardarUsuario({ id: j.usuario_id, apelido: j.apelido });
        setCodigoNovo(j.codigo_recuperacao);
        setAviso('ID criado! Anota o código de recuperação abaixo.');
      } else setAviso(j.erro ?? 'Nao consegui criar o ID agora.');
    } catch { setAviso('Fora do ar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  const recuperar = async () => {
    if (enviando || !recId.trim() || !recCodigo.trim()) return;
    setEnviando(true); setAviso('');
    try {
      const r = await fetch(`${BASE}/usuarios/recuperar`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario_id: recId.trim(), codigo: recCodigo.trim() }),
      });
      const j = await r.json();
      if (j.ok) {
        guardarUsuario({ id: j.usuario_id, apelido: j.apelido });
        setAviso('Bem-vindo de volta! Seu histórico foi puxado pelo ID.');
      } else setAviso(j.erro ?? 'Nao consegui recuperar agora.');
    } catch { setAviso('Fora do ar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  const publicar = async () => {
    if (enviando) return;
    setEnviando(true); setAviso('');
    try {
      const r = await fetch(`${BASE}/feed`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nome, texto, comunidade, usuario_id: usuario?.id ?? '' }),
      });
      const j = await r.json();
      if (j.ok) { setTexto(''); setAviso('Post publicado! 🎸'); buscar(); }
      else setAviso(j.erro ?? 'Nao consegui publicar agora.');
    } catch { setAviso('Feed fora do ar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  const criarConversa = async () => {
    if (!usuario || enviando) return;
    setEnviando(true);
    try {
      const r = await fetch(`${BASE}/conversas`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario_id: usuario.id, titulo: novoTitulo.trim() || 'Conversa com o Musinho' }),
      });
      const j = await r.json();
      if (j.ok) {
        setNovoTitulo('');
        await buscarConversas(usuario.id);
        setConversaAtiva(j.conversa.id);
        setMensagens([]);
      }
    } catch { /* tenta de novo depois */ }
    finally { setEnviando(false); }
  };

  const enviarMensagem = async () => {
    if (!usuario || !conversaAtiva || !novaMensagem.trim() || enviando) return;
    setEnviando(true);
    try {
      const r = await fetch(`${BASE}/conversas/mensagem`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ usuario_id: usuario.id, conversa_id: conversaAtiva, texto: novaMensagem.trim() }),
      });
      const j = await r.json();
      if (j.ok) { setNovaMensagem(''); buscarMensagens(usuario.id, conversaAtiva); }
      else setAviso(j.erro ?? 'Nao consegui enviar agora.');
    } catch { setAviso('Fora do ar agora. Tenta de novo em instantes.'); }
    finally { setEnviando(false); }
  };

  if (!posts) return null;
  const hora = (ts: number) =>
    new Date(ts * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10">
      <h2 className="text-2xl font-bold text-white">📻 Feed dos Ouvintes</h2>
      <p className="mt-1 text-sm text-zinc-400">
        Escreve o que você está ouvindo. Com seu ID de ouvinte, seus posts e conversas ficam guardados no
        seu perfil — banco de texto descentralizado, criado pelo Julio Cesar Campos Machado.
      </p>

      <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
        {usuario ? (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <span className="font-semibold text-white">👤 {usuario.apelido}</span>
            <span className="rounded bg-black/40 px-2 py-0.5 font-mono text-xs text-sky-300">{usuario.id}</span>
            <span className="text-xs text-zinc-400">seu ID de ouvinte neste aparelho — seus posts e conversas puxam por ele</span>
          </div>
        ) : (
          <div>
            <p className="text-sm font-semibold text-white">Cria seu ID de ouvinte (sem senha, sem e-mail)</p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome ou apelido" maxLength={30}
                className="rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
              <button onClick={registrar} disabled={enviando || nome.trim().length < 2}
                className="rounded-lg bg-sky-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
                Criar meu ID
              </button>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input value={recId} onChange={(e) => setRecId(e.target.value)} placeholder="Já tenho ID (usr-…)"
                className="rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
              <input value={recCodigo} onChange={(e) => setRecCodigo(e.target.value)} placeholder="Código de recuperação"
                className="rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
              <button onClick={recuperar} disabled={enviando || !recId.trim() || !recCodigo.trim()}
                className="rounded-lg bg-white/10 px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">
                Recuperar meu perfil
              </button>
            </div>
          </div>
        )}
        {codigoNovo && (
          <div className="mt-3 rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">
            Seu código de recuperação: <span className="font-mono font-bold">{codigoNovo}</span>
            <span className="block text-xs">Anota num lugar seguro. Com ele e seu ID, você recupera seu perfil em outro aparelho.</span>
            <button onClick={() => setCodigoNovo('')} className="mt-1 rounded bg-white/10 px-2 py-1 text-xs text-white">Já anotei</button>
          </div>
        )}
        {aviso && <p className="mt-2 text-xs text-amber-300">{aviso}</p>}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button onClick={buscar} className="rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-zinc-200">↻ Atualizar</button>
        {['', ...comunidades].map((c) => (
          <button key={c || 'geral'} onClick={() => setFiltro(c)}
            className={`rounded-full px-3 py-1 text-xs font-semibold ${filtro === c ? 'bg-sky-500 text-white' : 'bg-white/10 text-zinc-300'}`}>
            {ROTULOS[c] ?? c}
          </button>
        ))}
      </div>

      <div className="mt-4 grid gap-3 lg:grid-cols-5">
        <div className="space-y-3 lg:col-span-2">
          <div className="rounded-xl border border-white/10 bg-white/5 p-4">
            <h3 className="font-semibold text-white">Publicar no feed</h3>
            {!usuario && (
              <input value={nome} onChange={(e) => setNome(e.target.value)} placeholder="Seu nome ou apelido" maxLength={30}
                className="mt-3 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
            )}
            <textarea value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="O que você está ouvindo agora?" maxLength={280} rows={3}
              className="mt-2 w-full rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
            <div className="mt-2 flex items-center gap-2">
              <select value={comunidade} onChange={(e) => setComunidade(e.target.value)} className="rounded-lg bg-black/40 px-2 py-2 text-sm text-white">
                <option value="">Feed geral</option>
                {comunidades.map((c) => (<option key={c} value={c}>{ROTULOS[c] ?? c}</option>))}
              </select>
              <button onClick={publicar} disabled={enviando || !nome.trim() || !texto.trim()}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-sm font-bold text-white disabled:opacity-40">
                {enviando ? 'Publicando…' : 'Publicar'}
              </button>
            </div>
            <p className="mt-2 text-[11px] text-zinc-500">Feed público: não escreve dados pessoais. Sem links, com respeito — o Musinho modera.</p>
          </div>

          {usuario && (
            <div className="rounded-xl border border-white/10 bg-white/5 p-4">
              <h3 className="font-semibold text-white">💬 Minhas conversas</h3>
              <div className="mt-2 flex gap-2">
                <input value={novoTitulo} onChange={(e) => setNovoTitulo(e.target.value)} placeholder="Título da conversa" maxLength={60}
                  className="flex-1 rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
                <button onClick={criarConversa} disabled={enviando} className="rounded-lg bg-sky-500 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">Nova</button>
              </div>
              <div className="mt-2 space-y-1">
                {conversas.length === 0 && <p className="text-xs text-zinc-500">Nenhuma conversa ainda. Cria a primeira!</p>}
                {conversas.map((c) => (
                  <button key={c.id} onClick={() => { setConversaAtiva(c.id); buscarMensagens(usuario.id, c.id); }}
                    className={`block w-full rounded-lg px-3 py-2 text-left text-sm ${conversaAtiva === c.id ? 'bg-sky-500/20 text-white' : 'bg-black/30 text-zinc-300'}`}>
                    {c.titulo} <span className="font-mono text-[10px] text-zinc-500">{c.id}</span>
                  </button>
                ))}
              </div>
              {conversaAtiva && (
                <div className="mt-3">
                  <div className="max-h-48 space-y-1 overflow-y-auto">
                    {mensagens.length === 0 && <p className="text-xs text-zinc-500">Conversa vazia. Escreve a primeira mensagem — ela fica guardada no seu perfil.</p>}
                    {mensagens.map((m, i) => (
                      <p key={i} className="text-sm text-zinc-200">
                        <span className="text-[10px] text-zinc-500">{hora(m.ts)}</span>{' '}
                        <span className={`font-semibold ${m.de === 'musinho' ? 'text-emerald-300' : 'text-sky-300'}`}>{m.de === 'musinho' ? 'DJ Musinho' : 'Você'}:</span> {m.texto}
                      </p>
                    ))}
                    {aguardandoMusinho && <p className="text-xs text-amber-300">Musinho pensando na VM… pode levar 1–5 min 🎸</p>}
                  </div>
                  <div className="mt-2 flex gap-2">
                    <input value={novaMensagem} onChange={(e) => setNovaMensagem(e.target.value)} placeholder="Sua mensagem…" maxLength={500}
                      className="flex-1 rounded-lg bg-black/40 px-3 py-2 text-sm text-white placeholder:text-zinc-500" />
                    <button onClick={enviarMensagem} disabled={enviando || !novaMensagem.trim()} className="rounded-lg bg-emerald-500 px-3 py-2 text-sm font-bold text-white disabled:opacity-40">Enviar</button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2 lg:col-span-3">
          {posts.length === 0 && (
            <p className="rounded-xl border border-white/10 bg-white/5 p-4 text-sm text-zinc-400">Nenhum post aqui ainda. Seja o primeiro!</p>
          )}
          {posts.map((p) => (
            <article key={p.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  {p.autor}
                  {p.usuario_id ? <span className="ml-2 rounded bg-sky-500/20 px-1.5 py-0.5 font-mono text-[10px] text-sky-300">{p.usuario_id}</span> : null}
                </span>
                <span className="text-[11px] text-zinc-500">{hora(p.ts)}{p.comunidade ? ` · ${ROTULOS[p.comunidade] ?? p.comunidade}` : ''}</span>
              </div>
              <p className="mt-1 text-sm text-zinc-200">{p.texto}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
