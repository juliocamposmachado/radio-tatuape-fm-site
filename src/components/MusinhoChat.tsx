import { useCallback, useEffect, useRef, useState } from 'react';

/**
 * Chat do DJ Musinho estilo WhatsApp (pedido do Julio, 2026-12-19).
 * Conversa real com a IA local da VM via /api/musinho. As interações alimentam
 * a memória/persona do Musinho (consolidação noturna na VM).
 * Botão flutuante acima da barra do player (nunca a cobre); painel não
 * interrompe o áudio. Avatar animado com sprites adultos + status vivo da VM.
 */

const API = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho';
const BASE = import.meta.env.BASE_URL;
const ANDAR = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => `${BASE}musinho-sprites/andar-${i}.png`);
const ACENA = [`${BASE}musinho-sprites/acenar-alto.png`, `${BASE}musinho-sprites/acenar-baixo.png`];

const AVISO_IA =
  'Este chat é direto com a inteligência artificial da Rádio Tatuapé FM, que vive dentro da nossa VM. Suas interações contribuem para o aprendizado e o crescimento dela.';
const SAUDACAO =
  'Oi! Eu sou o DJ Musinho 🎸 Pergunta da programação, pede uma música pela Jukebox ou só troca uma ideia comigo!';

type Msg = { de: 'ouvinte' | 'musinho'; texto: string; hora: string };

function agora() {
  return new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}

function sessaoId() {
  try {
    let s = localStorage.getItem('musinho-sessao');
    if (!s) {
      s = 'web-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem('musinho-sessao', s);
    }
    return s;
  } catch {
    return 'web-anonimo';
  }
}

export default function MusinhoChat() {
  const [aberto, setAberto] = useState(false);

  // Entrada pela barra lateral / menu mobile (Julio, 2026-12-19 19:23).
  useEffect(() => {
    const abrir = () => setAberto(true);
    window.addEventListener('musinho:abrir-chat', abrir);
    return () => window.removeEventListener('musinho:abrir-chat', abrir);
  }, []);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [texto, setTexto] = useState('');
  const [digitando, setDigitando] = useState(false);
  const [status, setStatus] = useState('online · Rádio Tatuapé FM');
  const [frame, setFrame] = useState(0);
  const [acenando, setAcenando] = useState(false);
  const fimRef = useRef<HTMLDivElement>(null);
  const ultimoEnvio = useRef(0);
  const sessao = useRef(sessaoId());

  // status vivo da VM (a cada 20s, pausa com a aba oculta)
  useEffect(() => {
    let vivo = true;
    const buscar = async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`${API}/status`);
        const d = await r.json();
        if (vivo && d?.status) setStatus(d.status);
      } catch {
        /* mantém o último status */
      }
    };
    buscar();
    const t = setInterval(buscar, 20000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  // avatar animado: acena ao abrir, depois anda no lugar (só com o painel aberto)
  useEffect(() => {
    if (!aberto) return;
    setAcenando(true);
    const fimAceno = setTimeout(() => setAcenando(false), 1400);
    const t = setInterval(() => {
      if (!document.hidden) setFrame((f) => f + 1);
    }, 150);
    return () => {
      clearTimeout(fimAceno);
      clearInterval(t);
    };
  }, [aberto]);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, digitando, aberto]);

  const abrir = () => {
    setAberto(true);
    if (msgs.length === 0) {
      setMsgs([
        { de: 'musinho', texto: AVISO_IA, hora: agora() },
        { de: 'musinho', texto: SAUDACAO, hora: agora() },
      ]);
    }
  };

  const enviar = useCallback(async () => {
    const msg = texto.trim().slice(0, 300);
    if (!msg || digitando) return;
    if (Date.now() - ultimoEnvio.current < 2000) return;
    ultimoEnvio.current = Date.now();
    setTexto('');
    setMsgs((m) => [...m, { de: 'ouvinte', texto: msg, hora: agora() }]);
    setDigitando(true);
    // O Musinho pensa na VM (modelo local): a resposta pode levar
    // 1-2 min sob carga. Uma nova tentativa automática antes de desistir.
    const tentar = async (): Promise<string> => {
      const r = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mensagem: msg, sessao: sessao.current }),
      });
      const d = await r.json();
      return d?.resposta || 'Ops, travei um pouquinho! Tenta de novo? 🎸';
    };
    try {
      let resposta: string;
      try {
        resposta = await tentar();
      } catch {
        await new Promise((res) => setTimeout(res, 4000));
        resposta = await tentar();
      }
      setMsgs((m) => [...m, { de: 'musinho', texto: resposta, hora: agora() }]);
    } catch {
      setMsgs((m) => [
        ...m,
        { de: 'musinho', texto: 'Ops, perdi a conexão com a VM por um instante 😅 Tenta de novo?', hora: agora() },
      ]);
    } finally {
      setDigitando(false);
    }
  }, [texto, digitando]);

  const spriteAtual = acenando ? ACENA[frame % 2] : ANDAR[frame % ANDAR.length];

  return (
    <>
      <style>{`
        @keyframes musinho-respira { 0%,100% { transform: scale(1); } 50% { transform: scale(1.06); } }
        @keyframes musinho-pulso { 0% { box-shadow: 0 0 0 0 rgba(37,211,102,.45); } 70% { box-shadow: 0 0 0 14px rgba(37,211,102,0); } 100% { box-shadow: 0 0 0 0 rgba(37,211,102,0); } }
        @keyframes musinho-ponto { 0%,60%,100% { transform: translateY(0); opacity:.4; } 30% { transform: translateY(-4px); opacity:1; } }
        .musinho-respira { animation: musinho-respira 2.6s ease-in-out infinite; }
        .musinho-pulso { animation: musinho-pulso 2.2s ease-out infinite; }
        .musinho-ponto { animation: musinho-ponto 1.2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .musinho-respira, .musinho-pulso, .musinho-ponto { animation: none; }
        }
      `}</style>

      {/* Botão flutuante (acima da barra do player, nunca a cobre) */}
      {!aberto && (
        <button
          onClick={abrir}
          aria-label="Conversar com o DJ Musinho"
          className="fixed right-4 z-40 flex flex-col items-center gap-1"
          style={{ bottom: 'calc(72px + env(safe-area-inset-bottom, 0px) + 14px)' }}
        >
          <span className="musinho-pulso block h-14 w-14 overflow-hidden rounded-full border-2 border-white shadow-xl">
            <img
              src={`${BASE}musinho-avatar.jpg`}
              alt="DJ Musinho"
              className="musinho-respira h-full w-full object-cover"
              loading="lazy"
            />
          </span>
          <span className="rounded-full bg-[#008069] px-2 py-0.5 text-[10px] font-bold text-white shadow">
            Musinho
          </span>
        </button>
      )}

      {/* Painel do chat */}
      {aberto && (
        <div
          className="fixed right-3 z-40 flex flex-col overflow-hidden rounded-2xl shadow-2xl sm:right-4"
          style={{
            bottom: 'calc(72px + env(safe-area-inset-bottom, 0px) + 10px)',
            width: 'min(380px, calc(100vw - 24px))',
            height: 'min(560px, calc(100svh - 170px))',
          }}
          role="dialog"
          aria-label="Chat com o DJ Musinho"
        >
          {/* Cabeçalho estilo WhatsApp */}
          <div className="flex items-center gap-3 bg-[#008069] px-3 py-2">
            <div className="flex h-12 w-10 shrink-0 items-end justify-center overflow-hidden rounded-lg bg-white/15">
              <img src={spriteAtual} alt="DJ Musinho animado" className="h-12 w-auto" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold leading-tight text-white">DJ Musinho</p>
              <p className="truncate text-[11px] leading-tight text-white/85">
                <span className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#25D366] align-middle" />
                {status}
              </p>
              <p className="truncate text-[10px] leading-tight text-white/60">Você está falando com uma IA</p>
            </div>
            <button
              onClick={() => setAberto(false)}
              aria-label="Fechar chat"
              className="shrink-0 rounded-full p-1.5 text-white/90 hover:bg-white/15"
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                <path d="M18 6 6 18M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Conversa */}
          <div
            className="flex-1 space-y-2 overflow-y-auto px-3 py-3"
            style={{
              backgroundColor: '#ECE5DD',
              backgroundImage: 'radial-gradient(rgba(0,0,0,0.045) 1px, transparent 1px)',
              backgroundSize: '18px 18px',
            }}
          >
            {msgs.map((m, i) => (
              <div key={i} className={m.de === 'ouvinte' ? 'flex justify-end' : 'flex justify-start'}>
                <div
                  className={
                    'max-w-[82%] px-2.5 py-1.5 text-[13.5px] leading-snug text-[#111b21] shadow-sm ' +
                    (m.de === 'ouvinte'
                      ? 'rounded-lg rounded-tr-none bg-[#DCF8C6]'
                      : 'rounded-lg rounded-tl-none bg-white')
                  }
                >
                  <span className="whitespace-pre-wrap break-words">{m.texto}</span>
                  <span className="float-right ml-2 mt-1.5 text-[10px] text-[#667781]">{m.hora}</span>
                </div>
              </div>
            ))}
            {digitando && (
              <div className="flex justify-start">
                <div className="flex items-center gap-1 rounded-lg rounded-tl-none bg-white px-3 py-2.5 shadow-sm" aria-label="Musinho digitando">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="musinho-ponto inline-block h-1.5 w-1.5 rounded-full bg-[#8696a0]"
                      style={{ animationDelay: `${i * 0.18}s` }}
                    />
                  ))}
                </div>
              </div>
            )}
            <div ref={fimRef} />
          </div>

          {/* Campo de mensagem */}
          <div className="flex items-center gap-2 bg-[#F0F0F0] px-2.5 py-2">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value.slice(0, 300))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') enviar();
              }}
              placeholder="Mensagem para o Musinho"
              aria-label="Mensagem para o Musinho"
              className="min-w-0 flex-1 rounded-full bg-white px-4 py-2.5 text-[14px] text-[#111b21] outline-none placeholder:text-[#8696a0]"
            />
            <button
              onClick={enviar}
              disabled={digitando || !texto.trim()}
              aria-label="Enviar mensagem"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#008069] text-white shadow disabled:opacity-40"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M3.4 20.4 21.8 12 3.4 3.6l-.01 6.53L14 12 3.39 13.87z" />
              </svg>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
