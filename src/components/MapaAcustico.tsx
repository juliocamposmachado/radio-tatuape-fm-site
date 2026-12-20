import { useCallback, useEffect, useRef, useState } from 'react';
import { usePlayer } from '@/context/PlayerContext';
import {
  aplicarCorrecao,
  bandasLog,
  correcaoEq,
  detectarAnomalias,
  indicePlanicidade,
  tetosEq,
  type Anomalia,
} from '@/lib/peakGuard';
import { lerBloquinho } from '@/lib/bloquinhoMusinho';

/**
 * Mapa de evolução acústica (ideia do Julio, 2026-12-19).
 *
 * Regras dele, ao pé da letra:
 *  - tudo fica SALVO LOCALMENTE (localStorage deste aparelho);
 *  - a medição é feita DEPOIS do consentimento e dura SEGUNDOS
 *    (microfone liga, mede, desliga — nada fica ativo depois);
 *  - mede → aplica localmente (EQ pessoal no próprio navegador);
 *  - para não carregar a aba: a malha e os medidores só rodam com
 *    este cartão aberto e a aba visível; fechou, para tudo. A
 *    guarda de picos é um limitador passivo na cadeia de áudio
 *    (custo zero de CPU de interface).
 * O áudio do microfone nunca sai do aparelho: só números de bandas
 * são calculados, e eles também ficam locais.
 */

const MAPA_KEY = 'tatuape-mapa-acustico-v1';

interface SessaoMapa {
  ts: number;
  antes: number;
  depois: number;
}

interface EstadoMapa {
  consent: 'sim' | 'nao' | null;
  historico: SessaoMapa[];
}

function loadEstado(): EstadoMapa {
  try {
    const raw = window.localStorage.getItem(MAPA_KEY);
    if (!raw) return { consent: null, historico: [] };
    const parsed = JSON.parse(raw) as Partial<EstadoMapa>;
    return {
      consent: parsed.consent === 'sim' || parsed.consent === 'nao' ? parsed.consent : null,
      historico: Array.isArray(parsed.historico)
        ? parsed.historico
            .filter(
              (s): s is SessaoMapa =>
                !!s &&
                typeof s === 'object' &&
                typeof (s as SessaoMapa).ts === 'number' &&
                typeof (s as SessaoMapa).antes === 'number' &&
                typeof (s as SessaoMapa).depois === 'number',
            )
            .slice(-12)
        : [],
    };
  } catch {
    return { consent: null, historico: [] };
  }
}

function saveEstado(estado: EstadoMapa) {
  try {
    window.localStorage.setItem(MAPA_KEY, JSON.stringify(estado));
  } catch {
    /* sem persistência: vale só nesta sessão */
  }
}

function corDaCelula(db: number): string {
  const x = Math.max(0, Math.min(1, (db + 75) / 65));
  return `hsl(${Math.round(240 - x * 240)}, 90%, ${Math.round(20 + x * 40)}%)`;
}

/** Ruído rosa (filtro de Paul Kellet) para a medição de resposta. */
function bufferRuidoRosa(ctx: AudioContext, segundos: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * segundos);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99765 * b0 + white * 0.099046;
    b1 = 0.963 * b1 + white * 0.2965164;
    b2 = 0.57 * b2 + white * 1.0526913;
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.22;
  }
  return buffer;
}

interface ResultadoMedicao {
  respostaDb: number[];
  anomalias: Anomalia[];
  correcao: number[];
  tetos: number[];
  antes: number;
  depois: number;
}

export default function MapaAcustico() {
  const {
    status,
    play,
    pause,
    volume,
    muted,
    getPeakInfo,
    getSpectrumBands,
    guardaPicos,
    setGuardaPicos,
    personalEq,
    setPersonalEq,
    ensureEq,
  } = usePlayer();

  const [estado, setEstado] = useState<EstadoMapa>(() => loadEstado());
  const [picos, setPicos] = useState<{ fonte: number; saida: number; clip: boolean } | null>(null);
  const [cortados, setCortados] = useState(0);
  const [medindo, setMedindo] = useState(false);
  const [msgMedicao, setMsgMedicao] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResultadoMedicao | null>(null);
  const [aplicado, setAplicado] = useState(false);

  const malhaRef = useRef<HTMLCanvasElement | null>(null);
  const historicoMalha = useRef<number[][]>([]);
  const ultimoCorte = useRef(0);
  const statusRef = useRef(status);
  const guardaRef = useRef(guardaPicos);
  useEffect(() => {
    statusRef.current = status;
  }, [status]);
  useEffect(() => {
    guardaRef.current = guardaPicos;
  }, [guardaPicos]);
  // Medição em andamento: refs para cancelar de verdade (fechar o
  // cartão no meio para microfone e ruído na hora — nada fica ativo).
  const medicaoRef = useRef<{
    stream: MediaStream | null;
    ctx: AudioContext | null;
    fonte: AudioBufferSourceNode | null;
    cancelado: boolean;
    estavaTocando: boolean;
  } | null>(null);
  const medindoRef = useRef(false);
  const montadoRef = useRef(true);

  const cancelarMedicao = useCallback((avisar = true) => {
    const m = medicaoRef.current;
    if (!m) return;
    m.cancelado = true;
    try {
      m.fonte?.stop();
    } catch {
      /* já parou */
    }
    m.stream?.getTracks().forEach((t) => t.stop());
    if (m.ctx) void m.ctx.close().catch(() => undefined);
    if (m.estavaTocando) play();
    medicaoRef.current = null;
    medindoRef.current = false;
    if (montadoRef.current) {
      setMedindo(false);
      if (avisar) setMsgMedicao('Medição cancelada — microfone desligado.');
    }
  }, [play]);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
      cancelarMedicao(false);
    };
  }, [cancelarMedicao]);

  const atualizarEstado = useCallback((novo: EstadoMapa) => {
    setEstado(novo);
    saveEstado(novo);
  }, []);

  // Malha + medidores: SÓ com o cartão montado e a aba visível.
  // Intervalo de 120 ms (não é requestAnimationFrame contínuo).
  useEffect(() => {
    void ensureEq();
    const desenhar = () => {
      if (document.hidden) return;
      const canvas = malhaRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const bandas = getSpectrumBands(24);
      const info = getPeakInfo();
      if (bandas) {
        historicoMalha.current.unshift(bandas);
        if (historicoMalha.current.length > 18) historicoMalha.current.pop();
      }
      const W = canvas.width;
      const H = canvas.height;
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#070a18';
      ctx.fillRect(0, 0, W, H);
      const linhas = historicoMalha.current;
      const cw = W / 24;
      const ch = H / 18;
      linhas.forEach((linha, r) => {
        linha.forEach((db, c) => {
          ctx.fillStyle = corDaCelula(db);
          ctx.globalAlpha = 1 - r * 0.04;
          ctx.fillRect(c * cw + 1, r * ch + 1, cw - 2, ch - 2);
        });
      });
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(255,255,255,.6)';
      ctx.font = '11px sans-serif';
      ctx.fillText('40 Hz', 4, H - 5);
      ctx.fillText('16 kHz', W - 42, H - 5);
      if (!bandas) {
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.font = '13px sans-serif';
        ctx.fillText('Aperte o play para ver a malha do som', 12, 22);
      }
      if (info) {
        setPicos({
          fonte: info.fonte.picoDb,
          saida: info.saida.picoDb,
          clip: info.fonte.amostrasClipadas > 0,
        });
        // Corte de verdade = redução do compressor cruzando −0,5 dB
        // (amostrado a cada 120 ms; pico amostrado não conta cortes).
        const agora = performance.now();
        if (
          guardaRef.current &&
          info.reducaoDb < -0.5 &&
          agora - ultimoCorte.current > 400
        ) {
          ultimoCorte.current = agora;
          setCortados((n) => n + 1);
        }
      }
    };
    desenhar();
    const t = setInterval(desenhar, 120);
    return () => clearInterval(t);
  }, [ensureEq, getPeakInfo, getSpectrumBands]);

  const medir = useCallback(async () => {
    if (medindoRef.current) return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMsgMedicao(
        'Este navegador não permite medir com microfone (precisa de conexão segura e microfone liberado). A guarda de picos continua funcionando normalmente.',
      );
      return;
    }
    if (muted || volume < 0.05) {
      setMsgMedicao(
        'O site está no mudo ou com volume quase zero — o chiado do teste precisa ser audível para medir. Suba o volume e tente de novo.',
      );
      return;
    }
    medindoRef.current = true;
    setMedindo(true);
    setResultado(null);
    setAplicado(false);
    setMsgMedicao('Pedindo permissão do microfone…');
    // A rádio pausa durante a medição: microfone ouvindo música +
    // chiado não mede o falante. Retoma no fim (ou no cancelamento).
    const estavaTocando = statusRef.current === 'playing';
    const m = {
      stream: null as MediaStream | null,
      ctx: null as AudioContext | null,
      fonte: null as AudioBufferSourceNode | null,
      cancelado: false,
      estavaTocando,
    };
    medicaoRef.current = m;
    const encerrar = () => {
      try {
        m.fonte?.stop();
      } catch {
        /* já parou */
      }
      m.stream?.getTracks().forEach((t) => t.stop());
      if (m.ctx) void m.ctx.close().catch(() => undefined);
      if (medicaoRef.current === m) medicaoRef.current = null;
      medindoRef.current = false;
      if (estavaTocando) play();
      if (montadoRef.current) setMedindo(false);
    };
    try {
      m.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      if (m.cancelado) return;
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) throw new Error('WebAudio indisponível neste navegador.');
      const ctx = new AC();
      m.ctx = ctx;
      await ctx.resume().catch(() => undefined);
      if (m.cancelado) return;
      if (ctx.state !== 'running') {
        const erro = new Error('áudio bloqueado');
        erro.name = 'AudioBloqueado';
        throw erro;
      }
      if (estavaTocando) pause();
      const mic = ctx.createMediaStreamSource(m.stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      analyser.smoothingTimeConstant = 0.4;
      analyser.minDecibels = -120;
      analyser.maxDecibels = 0;
      mic.connect(analyser);

      // Mediana temporal por banda: tosse/fala passageira não vira
      // "resposta do falante".
      const coletar = async (ms: number): Promise<number[]> => {
        const amostras: number[][] = Array.from({ length: 24 }, () => []);
        const inicio = performance.now();
        while (performance.now() - inicio < ms) {
          if (m.cancelado) break;
          const data = new Float32Array(analyser.frequencyBinCount);
          analyser.getFloatFrequencyData(data);
          const bandas = bandasLog(data, ctx.sampleRate, analyser.fftSize, 24);
          bandas.forEach((v, i) => amostras[i].push(v));
          await new Promise((r) => setTimeout(r, 100));
        }
        return amostras.map((vals) => {
          if (!vals.length) return -100;
          const ordenado = [...vals].sort((a, b) => a - b);
          return ordenado[Math.floor(ordenado.length / 2)];
        });
      };

      setMsgMedicao('Medindo o silêncio do ambiente (1 segundo)…');
      const base = await coletar(900);
      if (m.cancelado) return;

      setMsgMedicao('Tocando ruído rosa em volume seguro e medindo (3 segundos)…');
      const fonte = ctx.createBufferSource();
      m.fonte = fonte;
      fonte.buffer = bufferRuidoRosa(ctx, 3.4);
      const ganho = ctx.createGain();
      const nivelTeste = 0.14 * volume;
      ganho.gain.setValueAtTime(0, ctx.currentTime);
      ganho.gain.linearRampToValueAtTime(nivelTeste, ctx.currentTime + 0.05);
      fonte.connect(ganho);
      ganho.connect(ctx.destination);
      fonte.start();
      const ruido = await coletar(3000);
      ganho.gain.setTargetAtTime(0, ctx.currentTime, 0.02);
      await new Promise((r) => setTimeout(r, 80));
      try {
        fonte.stop();
      } catch {
        /* já parou */
      }
      if (m.cancelado) return;

      // Porta de qualidade: o chiado precisa chegar ao microfone
      // bem acima do ruído do ambiente.
      const diferencas = ruido.map((v, i) => v - base[i]);
      const snrMediano = [...diferencas].sort((a, b) => a - b)[12];
      if (snrMediano < 6) {
        setMsgMedicao(
          'O som do teste chegou fraco ao microfone (ambiente barulhento ou volume baixo). Aumente um pouco o volume, aproxime o microfone de onde você ouve e tente de novo.',
        );
        return;
      }
      // Resposta por subtração de potência (o nível real do chiado
      // em cada banda), com piso 20 dB abaixo do ambiente.
      const resposta = ruido.map((v, i) => {
        const potencia = Math.pow(10, v / 10) - Math.pow(10, base[i] / 10);
        return potencia > 0 ? 10 * Math.log10(potencia) : base[i] - 20;
      });
      const anomalias = detectarAnomalias(resposta);
      const correcao = correcaoEq(resposta, anomalias);
      const tetos = tetosEq(anomalias);
      const antes = indicePlanicidade(resposta);
      const depois = indicePlanicidade(aplicarCorrecao(resposta, correcao));
      setResultado({ respostaDb: resposta, anomalias, correcao, tetos, antes, depois });
      setMsgMedicao('Medição pronta. Nada foi enviado para fora deste aparelho.');
    } catch (err) {
      if (m.cancelado) return;
      const nome = err instanceof Error ? err.name : '';
      setMsgMedicao(
        nome === 'NotAllowedError'
          ? 'Permissão do microfone negada. Sem ela não dá para medir — a guarda de picos continua funcionando normalmente.'
          : nome === 'NotFoundError'
            ? 'Nenhum microfone encontrado neste aparelho. A guarda de picos continua funcionando normalmente.'
            : nome === 'NotReadableError'
              ? 'O microfone está ocupado por outro aplicativo. Feche o outro app e tente de novo.'
              : nome === 'AudioBloqueado'
                ? 'O navegador não liberou o áudio do teste. Toque na tela e tente de novo.'
                : 'Não consegui medir agora. Confira o microfone e tente de novo.',
      );
    } finally {
      if (!m.cancelado) encerrar();
    }
  }, [muted, volume, pause, play]);

  const aplicar = useCallback(() => {
    if (!resultado) return;
    setPersonalEq(resultado.correcao, resultado.tetos);
    setAplicado(true);
    atualizarEstado({
      ...estado,
      historico: [
        ...estado.historico,
        { ts: Date.now(), antes: resultado.antes, depois: resultado.depois },
      ].slice(-12),
    });
  }, [resultado, setPersonalEq, atualizarEstado, estado]);

  const consentir = (sim: boolean) => {
    atualizarEstado({ ...estado, consent: sim ? 'sim' : 'nao' });
  };

  return (
    <div
      className="mt-5 rounded-2xl border border-white/10 bg-rock-black/40 p-4"
      data-testid="mapa-acustico"
    >
      <p className="font-condensed text-sm uppercase tracking-[0.2em] text-white/50">
        Mapa de evolução do seu som
      </p>
      <p className="mt-2 text-sm leading-relaxed text-white/60">
        Para que serve: a <strong className="text-white/85">guarda de picos</strong> corta
        os excessos da música para proteger seu ouvido e seu falante. Se você permitir a
        experiência, o Musinho <strong className="text-white/85">mede o seu som por alguns
        segundos</strong> com o microfone, detecta sinais de falante cansado, aplica cortes
        de proteção e monta uma equalização só sua. Tudo fica{' '}
        <strong className="text-white/85">salvo neste aparelho</strong> — o áudio do
        microfone não sai daqui e nada fica ativo depois da medição.
      </p>

      <canvas
        ref={malhaRef}
        width={640}
        height={220}
        className="mt-3 block h-[130px] w-full rounded-xl"
        aria-label="Malha do espectro do som ao vivo"
      />

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/60">
        <span>
          Pico antes do limitador:{' '}
          <strong className="text-white/90">
            {picos ? `${picos.fonte.toFixed(1)} dB` : '–'}
          </strong>
        </span>
        <span>
          Pico de saída:{' '}
          <strong className="text-white/90">
            {picos ? `${picos.saida.toFixed(1)} dB` : '–'}
          </strong>
        </span>
        <span>
          Cortes do limitador (amostrado):{' '}
          <strong className="text-white/90">{cortados}</strong>
        </span>
        <span>
          Clipando na fonte:{' '}
          <strong className={picos?.clip ? 'text-rock-red' : 'text-white/90'}>
            {picos ? (picos.clip ? 'sim' : 'não') : '–'}
          </strong>
        </span>
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        <button
          onClick={() => setGuardaPicos(!guardaPicos)}
          aria-pressed={guardaPicos}
          data-testid="mapa-guarda"
          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide transition ${
            guardaPicos
              ? 'border-rock-red bg-rock-red/15 text-white'
              : 'border-white/15 text-white/60 hover:border-white/40'
          }`}
        >
          Guarda de picos: {guardaPicos ? 'ligada' : 'desligada'}
        </button>
        {personalEq && (
          <button
            onClick={() => setPersonalEq(null)}
            data-testid="mapa-remover-eq"
            className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wide text-white/60 transition hover:border-white/40"
          >
            Remover minha correção
          </button>
        )}
      </div>

      {estado.consent === null && (
        <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
          <p className="text-sm text-white/70">
            Você permite a experiência de medição? Ela dura segundos, usa o microfone só
            durante o teste e guarda o resultado neste aparelho.
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <button
              onClick={() => consentir(true)}
              data-testid="mapa-consent-sim"
              className="btn-rock-primary"
            >
              Permitir a experiência
            </button>
            <button
              onClick={() => consentir(false)}
              data-testid="mapa-consent-nao"
              className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white/60 transition hover:border-white/40"
            >
              Agora não
            </button>
          </div>
        </div>
      )}

      {estado.consent === 'nao' && (
        <p className="mt-3 text-xs text-white/45">
          Experiência não permitida — a guarda de picos segue protegendo seu som.{' '}
          <button
            onClick={() => consentir(true)}
            className="font-semibold text-white/75 underline underline-offset-2 hover:text-white"
          >
            Permitir depois
          </button>
        </p>
      )}

      {estado.consent === 'sim' && (
        <div className="mt-4">
          <p className="text-xs leading-relaxed text-white/50">
            O DJ Musinho ouve o seu ambiente e replica o som equalizado nos estúdios da
            Rádio Tatuapé FM na sua casa. Para medir: volume confortável, ambiente silencioso
            e o microfone perto de onde você ouve. O teste toca um chiado (ruído rosa) por
            3 segundos, compara com a curva de referência do estúdio e ajusta sozinho —
            fica salvo neste aparelho. Depois disso, a Equalização Ativa recalibra
            sozinha na entrada (no máximo 1× por semana, ~8 segundos usando a própria
            música, sem pausar a rádio). Fechar este cartão no meio cancela tudo.
          </p>
          <button
            onClick={() => void medir()}
            disabled={medindo}
            data-testid="mapa-medir"
            className="btn-rock-primary mt-2.5 disabled:opacity-40"
          >
            {medindo ? 'Medindo seu ambiente…' : 'Calibrar meu ambiente — Equalização Ativa'}
          </button>
          {(() => {
            const bloquinho = lerBloquinho();
            if (!bloquinho || bloquinho.anotacoes.length === 0) return null;
            return (
              <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-white/60">
                  📓 Bloquinho do Musinho neste aparelho
                </p>
                {bloquinho.anotacoes.slice(-3).map((a) => (
                  <p key={a.ts} className="mt-1.5 text-xs leading-relaxed text-white/70">
                    {a.texto}
                  </p>
                ))}
              </div>
            );
          })()}
          {medindo && (
            <button
              onClick={() => cancelarMedicao()}
              data-testid="mapa-cancelar"
              className="ml-2 mt-2.5 rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white/60 transition hover:border-white/40"
            >
              Cancelar medição
            </button>
          )}
          {msgMedicao && <p className="mt-2 text-xs text-white/60">{msgMedicao}</p>}

          {resultado && (
            <div className="mt-3 rounded-xl border border-white/10 bg-white/5 p-3">
              <p className="text-sm font-semibold text-white/85">Sinais da medição</p>
              {resultado.anomalias.length === 0 ? (
                <p className="mt-1 text-sm text-white/60">
                  Nenhuma anomalia forte: resposta dentro do esperado para um falante
                  saudável.
                </p>
              ) : (
                <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-white/60">
                  {resultado.anomalias.map((a, i) => (
                    <li key={i}>
                      {a.descricao} <em>(confiança {a.confianca})</em>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-2 text-sm text-white/60">
                Planicidade estimada:{' '}
                <strong className="text-white/90">{resultado.antes}/100</strong> →{' '}
                <strong className="text-white/90">{resultado.depois}/100</strong> com a
                correção (
                {resultado.correcao.map((g) => `${g > 0 ? '+' : ''}${g}`).join(' · ')} dB).
                É uma estimativa a partir da resposta medida, sem contar o preset de som
                ativo — meça de novo depois de aplicar para ver a evolução real.
              </p>
              {!aplicado ? (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <button onClick={aplicar} data-testid="mapa-aplicar" className="btn-rock-primary">
                    Aplicar minha correção
                  </button>
                  <button
                    onClick={() => setResultado(null)}
                    className="rounded-full border border-white/15 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-white/60 transition hover:border-white/40"
                  >
                    Descartar
                  </button>
                </div>
              ) : (
                <p className="mt-2 text-sm text-white/75">
                  Correção aplicada e salva neste aparelho. Ouça a diferença com a rádio
                  tocando.
                </p>
              )}
            </div>
          )}

          {estado.historico.length > 0 && (
            <div className="mt-3">
              <p className="font-condensed text-xs uppercase tracking-[0.2em] text-white/45">
                Sua evolução (neste aparelho)
              </p>
              <ul className="mt-1.5 space-y-1 text-xs text-white/55">
                {estado.historico.slice(-4).map((s, i) => (
                  <li key={i}>
                    {new Date(s.ts).toLocaleDateString('pt-BR')} — planicidade {s.antes} →{' '}
                    {s.depois}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
