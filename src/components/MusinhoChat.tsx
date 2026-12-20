import { useCallback, useEffect, useRef, useState } from 'react';
import PlasmaMusinhoGL from './PlasmaMusinhoGL';

/**
 * Chat do DJ Musinho estilo WhatsApp (pedido do Julio, 2026-12-19).
 * Conversa real com a IA local da VM via /api/musinho. As interações alimentam
 * a memória/persona do Musinho (consolidação noturna na VM).
 * Botão flutuante acima da barra do player (nunca a cobre); painel não
 * interrompe o áudio. Avatar animado com sprites adultos + status vivo da VM.
 */

const API = 'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/musinho';
const BASE = import.meta.env.BASE_URL;

type Humor = 'neutro' | 'animado' | 'timido' | 'pensando' | 'falando';

const SPRITES: Record<Humor, string> = {
  neutro: `${BASE}musinho-sprites-v3/neutro.webp`,
  animado: `${BASE}musinho-sprites-v3/animado.webp`,
  timido: `${BASE}musinho-sprites-v3/timido.webp`,
  pensando: `${BASE}musinho-sprites-v3/pensando.webp`,
  falando: `${BASE}musinho-sprites-v3/falando.webp`,
};

const HUMOR_INFO: Record<Humor, { cor: string; brilho: string; rotulo: string }> = {
  neutro: { cor: '#38bdf8', brilho: 'rgba(56,189,248,.48)', rotulo: 'tranquilo' },
  animado: { cor: '#22c55e', brilho: 'rgba(34,197,94,.52)', rotulo: 'animado' },
  timido: { cor: '#f43f5e', brilho: 'rgba(244,63,94,.50)', rotulo: 'tímido' },
  pensando: { cor: '#facc15', brilho: 'rgba(250,204,21,.55)', rotulo: 'pensando' },
  falando: { cor: '#2dd4bf', brilho: 'rgba(45,212,191,.50)', rotulo: 'falando' },
};

function normalizar(texto: string) {
  return texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

function classificarHumor(texto: string): Humor {
  const t = normalizar(texto).trim();
  if (!t) return 'neutro';

  const pessoal =
    /\b(idade|quantos anos|namora|namorado|namorada|casado|casada|mora|endereco|familia|mae|pai|irmao|irma|segredo|telefone|whatsapp pessoal|beijo|abraco)\b|voce gosta de mim|me ama|gosta de mim|onde voce mora|quem e voce de verdade/;
  if (pessoal.test(t)) return 'timido';

  const animado =
    /\b(obrigado|obrigada|legal|incrivel|amei|parabens|show|festa|rock|musica|jukebox|programacao|grade|horario|radio|toca|pedir|pedido|quero ouvir)\b|que horas|qual musica|muito bom|boa noite|bom dia|boa tarde|oi|ola/;
  if (animado.test(t)) return 'animado';

  return 'neutro';
}

const AVISO_IA =
  'Este chat é direto com o DJ Musinho, a inteligência artificial da Rádio Tatuapé FM. Ele roda 100% local, dentro da nossa VM (modelo qwen2.5:3b, sem nuvem) — por isso as respostas levam de 1 a 5 minutos e entram numa fila: ele está pensando de verdade, não quebrou! Nosso modelo tem limites — é o que a nossa VM aguenta hoje, trabalhando com o que temos. Conforme os fundos entrarem (Jukebox, apoios), a gente melhora a máquina e ele fica mais rápido e mais inteligente. Quem quiser testar e interagir, seja bem-vindo: cada conversa ensina o Musinho a cuidar melhor de você. 🎧';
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
  const fechadoEm = useRef(0);
  useEffect(() => {
    // Ignora abertura disparada logo após o fechamento (clique que atravessa).
    const abrir = () => { if (Date.now() - fechadoEm.current > 800) setAberto(true); };
    window.addEventListener('musinho:abrir-chat', abrir);
    return () => window.removeEventListener('musinho:abrir-chat', abrir);
  }, []);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  // Buffer da aba limitado (Julio, 2026-12-20): guarda as ultimas 24
  // mensagens; as antigas viram um resumo compacto (contagem + assuntos)
  // para a aba nunca encher de informacao nem pesar.
  const compactar = (lista: Msg[]): Msg[] => {
    const LIMITE = 24;
    if (lista.length <= LIMITE) return lista;
    const antigas = lista.slice(0, lista.length - LIMITE + 1);
    const recentes = lista.slice(lista.length - LIMITE + 1);
    const assuntos = antigas
      .filter((m) => m.de === 'ouvinte')
      .map((m) => m.texto.slice(0, 28))
      .slice(-3)
      .join(' · ');
    return [
      { de: 'musinho', texto: `📦 Conversa anterior resumida (${antigas.length} mensagens guardadas na minha memória${assuntos ? `: ${assuntos}…` : ''})`, hora: antigas[antigas.length - 1]?.hora || '' },
      ...recentes,
    ];
  };
  const [texto, setTexto] = useState('');
  const [digitando, setDigitando] = useState(false);
  const [filaInfo, setFilaInfo] = useState<{ posicao: number; estimativaS: number } | null>(null);
  const [status, setStatus] = useState('online · Rádio Tatuapé FM');
  const [humor, setHumor] = useState<Humor>('neutro');
  // Disparos reais da esfera de plasma nesta sessão (diário dele).
  const [disparos, setDisparos] = useState(0);
  useEffect(() => {
    const aoDisparar = () => setDisparos((n) => n + 1);
    window.addEventListener('musinho:disparo', aoDisparar);
    return () => window.removeEventListener('musinho:disparo', aoDisparar);
  }, []);
  const fimRef = useRef<HTMLDivElement>(null);
  const ultimoEnvio = useRef(0);
  const humorTimer = useRef<number | undefined>(undefined);
  const sessao = useRef(sessaoId());

  const humorAtual: Humor = digitando ? 'pensando' : humor;
  const humorInfo = HUMOR_INFO[humorAtual];

  const voltarHumor = useCallback((destino: Humor, espera = 4200) => {
    window.clearTimeout(humorTimer.current);
    humorTimer.current = window.setTimeout(() => setHumor(destino), espera);
  }, []);

  // Pré-carrega as cinco poses para a troca ser um crossfade, nunca um piscar.
  useEffect(() => {
    Object.values(SPRITES).forEach((src) => {
      const img = new Image();
      img.src = src;
    });
    return () => window.clearTimeout(humorTimer.current);
  }, []);

  // status vivo da VM (a cada 20s, pausa com a aba oculta)
  useEffect(() => {
    let vivo = true;
    const buscar = async () => {
      if (document.hidden) return;
      const ctrl = new AbortController();
      const relogio = window.setTimeout(() => ctrl.abort(), 10000);
      try {
        const r = await fetch(`${API}/status`, { signal: ctrl.signal });
        const d = await r.json();
        if (vivo && d?.status) setStatus(d.status);
      } catch {
        /* mantém o último status */
      } finally {
        window.clearTimeout(relogio);
      }
    };
    buscar();
    const t = setInterval(buscar, 30000);
    return () => {
      vivo = false;
      clearInterval(t);
    };
  }, []);

  useEffect(() => {
    fimRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, digitando, aberto]);

  const abrir = () => {
    setAberto(true);
    setHumor('animado');
    window.clearTimeout(humorTimer.current);
    humorTimer.current = window.setTimeout(() => {
      setHumor('falando');
      voltarHumor('neutro', 3600);
    }, 1300);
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
    const humorPergunta = classificarHumor(msg);
    window.clearTimeout(humorTimer.current);
    setHumor(humorPergunta);
    setTexto('');
    setMsgs((m) => compactar([...m, { de: 'ouvinte', texto: msg, hora: agora() }]));
    setDigitando(true);
    // Ponte com fila (engenharia sem pressa): o pacote fecha, é enviado
    // uma única vez e o site aguarda consultando o ticket a cada 8s —
    // sem conexão pendurada, sem rajada de tentativas, sem perder a
    // resposta se a geração demorar.
    const aguardarTicket = async (ticket: string): Promise<string> => {
      const limite = Date.now() + 12 * 60 * 1000;
      while (Date.now() < limite) {
        await new Promise((res) => setTimeout(res, 8000));
        try {
          const ctrl = new AbortController();
          const relogio = window.setTimeout(() => ctrl.abort(), 10000);
          try {
            const r = await fetch(`${API}/resposta?ticket=${ticket}`, { signal: ctrl.signal });
            const d = await r.json();
            if (d?.pronto) return d.resposta || 'Ops, travei um pouquinho! Tenta de novo? 🎸';
            if (typeof d?.posicao === 'number') setFilaInfo({ posicao: d.posicao, estimativaS: d.estimativa_s || 150 });
          } finally {
            window.clearTimeout(relogio);
          }
        } catch {
          // consulta falhou: espera o próximo ciclo, sem pressa
        }
      }
      return 'Estou demorando mais que o normal por aqui 😅 Sua mensagem ficou guardada na minha fila — tenta de novo em alguns minutos?';
    };
    const enviarPacote = async (): Promise<string> => {
      const ctrl = new AbortController();
      const relogio = window.setTimeout(() => ctrl.abort(), 20000);
      try {
        const r = await fetch(API, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mensagem: msg, sessao: sessao.current }),
          signal: ctrl.signal,
        });
        const d = await r.json();
        if (d?.ticket) return aguardarTicket(d.ticket);
        return d?.resposta || 'Ops, travei um pouquinho! Tenta de novo? 🎸';
      } finally {
        window.clearTimeout(relogio);
      }
    };
    try {
      let resposta: string;
      try {
        resposta = await enviarPacote();
      } catch {
        await new Promise((res) => setTimeout(res, 6000));
        resposta = await enviarPacote();
      }
      setMsgs((m) => compactar([...m, { de: 'musinho', texto: resposta, hora: agora() }]));
      setHumor('falando');
      voltarHumor(humorPergunta);
    } catch {
      setMsgs((m) => compactar([
        ...m,
        { de: 'musinho', texto: 'Ops, perdi a conexão com a VM por um instante 😅 Tenta de novo?', hora: agora() },
      ]));
      setHumor('falando');
      voltarHumor(humorPergunta);
    } finally {
      setDigitando(false);
      setFilaInfo(null);
    }
  }, [texto, digitando, voltarHumor]);

  return (
    <>
      <style>{`
        @keyframes musinho-ponto { 0%,60%,100% { transform: translateY(0); opacity:.4; } 30% { transform: translateY(-4px); opacity:1; } }
        @keyframes musinho-energia { 0%,100% { opacity:.55; transform:scale(.92); } 50% { opacity:1; transform:scale(1.08); } }
        @keyframes musinho-flutua { 0%,100% { transform:translateY(0); } 50% { transform:translateY(-2px); } }
        .musinho-ponto { animation: musinho-ponto 1.2s ease-in-out infinite; }
        .musinho-palco {
          --musinho-cor:${humorInfo.cor};
          --musinho-brilho:${humorInfo.brilho};
          border:2px solid var(--musinho-cor);
          box-shadow:0 0 0 3px color-mix(in srgb, var(--musinho-cor) 24%, transparent), 0 0 22px var(--musinho-brilho), 0 10px 24px rgba(0,0,0,.28);
          transition:border-color .5s ease, box-shadow .5s ease, background-color .5s ease;
        }
        .musinho-halo {
          background:radial-gradient(circle, var(--musinho-brilho) 0%, transparent 68%);
          animation:musinho-energia 2.4s ease-in-out infinite;
          transition:background .5s ease;
        }
        .musinho-sprite {
          filter:drop-shadow(0 0 7px var(--musinho-brilho));
          transition:opacity .45s ease, transform .45s ease, filter .5s ease;
          will-change:opacity, transform;
        }
        .musinho-pose-animado { transform:translateX(-50%) translateY(-2px) scale(1.035); }
        .musinho-pose-timido { transform:translateX(-50%) rotate(-2deg) scale(.965); }
        .musinho-pose-pensando { transform:translateX(-50%) rotate(1.4deg) scale(.99); }
        .musinho-pose-falando { transform:translateX(-50%) translateY(-1px) scale(1.015); }
        .musinho-flutua { animation:musinho-flutua 2.8s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .musinho-ponto, .musinho-halo, .musinho-flutua { animation: none; }
          .musinho-sprite, .musinho-palco { transition: none; }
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
          <span className="musinho-palco relative block h-16 w-16 overflow-hidden rounded-full bg-[#071018]">
            <span className="absolute inset-0" aria-hidden="true">
              <PlasmaMusinhoGL cor={humorInfo.cor} pensando={digitando} />
            </span>
            {(Object.keys(SPRITES) as Humor[]).map((pose) => (
              <img
                key={pose}
                src={SPRITES[pose]}
                alt={pose === humorAtual ? `DJ Musinho ${humorInfo.rotulo}` : ''}
                aria-hidden={pose !== humorAtual}
                className={`musinho-sprite musinho-pose-${humorAtual} absolute left-1/2 top-[5px] h-[150px] w-auto max-w-none -translate-x-1/2 object-contain ${pose === humorAtual ? 'opacity-100' : 'opacity-0'}`}
                loading="lazy"
                draggable={false}
              />
            ))}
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
            <div className="musinho-palco relative h-[62px] w-[62px] shrink-0 overflow-hidden rounded-2xl bg-[#071018]" role="img" aria-label={`DJ Musinho ${humorInfo.rotulo}`}>
              <span className="absolute inset-0" aria-hidden="true">
                <PlasmaMusinhoGL cor={humorInfo.cor} pensando={digitando} />
              </span>
              {(Object.keys(SPRITES) as Humor[]).map((pose) => (
                <img
                  key={pose}
                  src={SPRITES[pose]}
                  alt={pose === humorAtual ? `DJ Musinho ${humorInfo.rotulo}` : ''}
                  aria-hidden={pose !== humorAtual}
                  className={`musinho-sprite musinho-pose-${humorAtual} absolute left-1/2 top-[3px] h-[142px] w-auto max-w-none -translate-x-1/2 object-contain ${pose === humorAtual ? 'opacity-100' : 'opacity-0'}`}
                  draggable={false}
                />
              ))}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-[15px] font-bold leading-tight text-white">DJ Musinho</p>
              <p className="truncate text-[11px] leading-tight text-white/85">
                <span
                  className="mr-1 inline-block h-1.5 w-1.5 rounded-full align-middle transition-colors duration-500"
                  style={{ backgroundColor: humorInfo.cor, boxShadow: `0 0 8px ${humorInfo.brilho}` }}
                />
                {status} · {humorInfo.rotulo}
              </p>
              <p className="truncate text-[10px] leading-tight text-white/60">
                {disparos > 0 ? `⚡ ${disparos} disparos na esfera · ` : ''}Você está falando com uma IA
              </p>
            </div>
            <button
              onClick={() => { fechadoEm.current = Date.now(); setAberto(false); }}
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
              <div className="flex flex-col items-start gap-1">
                <span className="text-[11px] text-[#667781]">{filaInfo ? `Sua resposta está na fila (posição ${filaInfo.posicao}, ~${Math.max(1, Math.round(filaInfo.estimativaS / 60))} min). Segura aí 🎧` : 'Musinho pensando na VM… pode levar 1–5 min 🧠'}</span>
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
              onChange={(e) => {
                const valor = e.target.value.slice(0, 300);
                setTexto(valor);
                if (!digitando) {
                  window.clearTimeout(humorTimer.current);
                  setHumor(classificarHumor(valor));
                }
              }}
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
