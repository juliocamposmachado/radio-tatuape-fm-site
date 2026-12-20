import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { STREAM_HTTP_URL } from '@/data/site';
import { bandasLog, medirPicos, type MedidaPicos } from '@/lib/peakGuard';
import { calibrarAmbienteAutonomo } from '@/lib/equalizacaoAtiva';
import { calibracaoExistente } from '@/lib/bloquinhoMusinho';
import {
  DEFAULT_PREFS,
  getDevice,
  getPreset,
  loadAudioSetup,
  saveAudioSetup,
  type AudioSetupPrefs,
  type DeviceId,
  type NotificationChoice,
  type PresetId,
} from '@/lib/audioSetup';
import {
  registrarPresetRotina,
  registrarVisitaRotina,
  registrarVolumeRotina,
  volumeDeSempre,
} from '@/lib/rotinaSom';

export type PlayerStatus =
  | 'idle'
  | 'connecting'
  | 'playing'
  | 'paused'
  | 'offline'
  | 'error';

/**
 * Estado do equalizador WebAudio:
 * - idle: ainda não foi pedido (nenhum gesto do ouvinte);
 * - probing: verificando se o servidor do stream libera o áudio (CORS);
 * - ready: cadeia de filtros ativa, presets valem de verdade;
 * - unavailable: o servidor não envia CORS — o navegador silenciaria
 *   o áudio se a cadeia fosse ligada, então o EQ fica aguardando a
 *   liberação do servidor (volume e aparelho funcionam normalmente);
 * - error: WebAudio indisponível neste navegador.
 */
export type EqStatus = 'idle' | 'probing' | 'ready' | 'unavailable' | 'error';

export type SetupStep = 'welcome' | 'device' | 'sound' | 'notify' | 'done';

interface PlayerState {
  status: PlayerStatus;
  volume: number;
  muted: boolean;
  play: () => void;
  pause: () => void;
  toggle: () => void;
  setVolume: (v: number) => void;
  toggleMute: () => void;
  retry: () => void;
  // Configuração de som (primeira visita + botão "Ajustar som")
  audioSetup: AudioSetupPrefs | null;
  setupOpen: boolean;
  setupStartStep: SetupStep;
  openSetup: (step?: SetupStep) => void;
  closeSetup: () => void;
  dismissSetup: () => void;
  updateSetupPrefs: (partial: Partial<AudioSetupPrefs>) => void;
  applyDevice: (device: DeviceId) => void;
  applyPreset: (preset: PresetId) => void;
  setNotificationChoice: (choice: NotificationChoice) => void;
  eqStatus: EqStatus;
  ensureEq: () => Promise<EqStatus>;
  // Energia do áudio por banda (0–255), para visuais que pulsam com a
  // música. Null quando a cadeia WebAudio ainda não está ativa.
  getBandEnergy: () => { low: number; mid: number; presence: number; high: number } | null;
  // Mapa de evolução acústica (Julio, 2026-12-19): picos reais da
  // fonte (antes do limitador) e da saída, espectro em bandas log e
  // a guarda de picos que corta excessos para proteger o falante.
  getPeakInfo: () => { fonte: MedidaPicos; saida: MedidaPicos; reducaoDb: number } | null;
  getSpectrumBands: (nBandas?: number) => number[] | null;
  guardaPicos: boolean;
  setGuardaPicos: (ativo: boolean) => void;
  // EQ pessoal da calibração com microfone (4 bandas, ±6 dB),
  // somado ao preset. Null = sem calibração pessoal. Os tetos são
  // os limites de proteção por banda (falante sofrendo): o total
  // preset+pessoal nunca passa deles.
  personalEq: number[] | null;
  setPersonalEq: (ganhosDb: number[] | null, tetosDb?: number[] | null) => void;
}

export const EQ_PERSONAL_KEY = 'tatuape-eq-pessoal-v1';
export const GUARDA_PICOS_KEY = 'tatuape-guarda-picos-v1';

function loadPersonalEq(): { gainsDb: number[]; tetosDb: number[] | null } | null {
  try {
    const raw = window.localStorage.getItem(EQ_PERSONAL_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { gainsDb?: unknown; tetosDb?: unknown };
    const valido = (v: unknown, maxAbs: number): v is number[] =>
      Array.isArray(v) &&
      (v.length === EQ_BANDS.length || v.length === 4) &&
      v.every((g) => typeof g === 'number' && Number.isFinite(g) && Math.abs(g) <= maxAbs);
    if (!valido(parsed.gainsDb, 6)) return null;
    // Migração 4→6 bandas: calibração antiga ganha zeros nas bandas novas.
    while (parsed.gainsDb.length < EQ_BANDS.length) parsed.gainsDb.push(0);
    return {
      gainsDb: parsed.gainsDb,
      tetosDb: valido(parsed.tetosDb, 12) ? parsed.tetosDb : null,
    };
  } catch {
    return null;
  }
}

function loadGuardaPicos(): boolean {
  try {
    return window.localStorage.getItem(GUARDA_PICOS_KEY) !== 'off';
  } catch {
    return true;
  }
}

/** Curva do teto rígido: y = clamp(x, −limite, limite). */
function curvaTeto(limite: number): Float32Array {
  const curva = new Float32Array(2048);
  for (let i = 0; i < curva.length; i += 1) {
    const x = (i / (curva.length - 1)) * 2 - 1;
    curva[i] = Math.max(-limite, Math.min(limite, x));
  }
  return curva;
}

const PlayerContext = createContext<PlayerState | null>(null);

const RECONNECT_DELAY = 4000;
const MAX_RETRIES = 3;
// OFFLINE só aparece depois que as tentativas de reconexão se esgotam.
// Durante a conexão (e nas primeiras falhas), o status fica
// "connecting" — nada de piscar OFFLINE vermelho ao apertar o play.
const OFFLINE_AFTER_RETRIES = MAX_RETRIES;
// Se o stream travar sem erro (conexao pendurada), o navegador dispara
// 'stalled'/'waiting' e fica em "connecting" para sempre. Este watchdog
// forca uma reconexao se nada voltar a tocar nesse prazo.
const STALL_WATCHDOG_MS = 8000;

// Bandas do equalizador: [tipo, frequência Hz, Q]
const EQ_BANDS: Array<{ type: BiquadFilterType; frequency: number; q?: number }> = [
  { type: 'lowshelf', frequency: 120 },
  { type: 'peaking', frequency: 500, q: 0.9 },
  { type: 'peaking', frequency: 2500, q: 0.9 },
  { type: 'peaking', frequency: 3500, q: 1.1 },
  { type: 'highshelf', frequency: 8000 },
  { type: 'highshelf', frequency: 12000 },
];

export function PlayerProvider({ children }: { children: ReactNode }) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [status, setStatus] = useState<PlayerStatus>('idle');
  // Preferências da configuração de som (null = primeira visita).
  const [audioSetup, setAudioSetup] = useState<AudioSetupPrefs | null>(() =>
    typeof window !== 'undefined' ? loadAudioSetup() : null,
  );
  // Rotina do som (Julio, 2026-12-20): quem já tem rotina formada
  // recebe "o som de sempre" — o volume habitual deste período do
  // dia. Sem rotina, vale a configuração salva (ou o padrão).
  const [volume, setVolumeState] = useState(
    () =>
      (typeof window !== 'undefined' ? volumeDeSempre() : null) ??
      audioSetup?.volume ??
      0.8,
  );
  const rotinaTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    registrarVisitaRotina();
  }, []);
  const [muted, setMuted] = useState(false);
  const [setupOpen, setSetupOpen] = useState(false);
  const [setupStartStep, setSetupStartStep] = useState<SetupStep>('welcome');
  const [eqStatus, setEqStatus] = useState<EqStatus>('idle');
  const retryCount = useRef(0);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stallTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wantPlay = useRef(false);

  // Cadeia WebAudio do equalizador (criada só após gesto do ouvinte).
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaElementAudioSourceNode | null>(null);
  const sourceElementRef = useRef<HTMLAudioElement | null>(null);
  const filtersRef = useRef<BiquadFilterNode[]>([]);
  const makeupGainRef = useRef<GainNode | null>(null);
  const volumeGainRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  // Mapa acústico: compressor guardado para a guarda de picos e um
  // analisador na fonte (antes do limitador) para medir o pico real
  // que chega — a saída sozinha esconderia o excesso já cortado.
  const compressorRef = useRef<DynamicsCompressorNode | null>(null);
  // Teto rígido de −3 dB (WaveShaper) depois do compressor: nenhum
  // ratio finito de compressor segura o teto para entradas quentes.
  const tetoRef = useRef<WaveShaperNode | null>(null);
  const analyserPreRef = useRef<AnalyserNode | null>(null);
  const [guardaPicos, setGuardaPicosState] = useState<boolean>(() =>
    typeof window !== 'undefined' ? loadGuardaPicos() : true,
  );
  const guardaRef = useRef(guardaPicos);
  const [personalEq, setPersonalEqState] = useState<number[] | null>(() => {
    if (typeof window === 'undefined') return null;
    // Ajuste guiado por link (?eq=6,-1,1.5,2,1.5,1): o Julio pede, o Muse
    // manda o link, o aparelho aplica e guarda no bloquinho. So neste aparelho.
    try {
      const eq = new URLSearchParams(window.location.search).get('eq');
      if (eq) {
        const ganhos = eq.split(',').map((v) => Math.max(-6, Math.min(6, Number(v) || 0)));
        if (ganhos.length === 6) return ganhos;
      }
    } catch { /* segue o guardado */ }
    return loadPersonalEq()?.gainsDb ?? null;
  });
  const personalEqRef = useRef<number[] | null>(personalEq);
  const eqAtivaTentadaRef = useRef(false);
  const personalTetosRef = useRef<number[] | null>(
    typeof window !== 'undefined' ? (loadPersonalEq()?.tetosDb ?? null) : null,
  );
  const eqProbeRef = useRef<Promise<EqStatus> | null>(null);
  const eqStatusRef = useRef<EqStatus>('idle');
  const presetRef = useRef<PresetId>(audioSetup?.preset ?? 'equilibrado');
  const volumeRef = useRef(volume);
  const mutedRef = useRef(false);

  // Playback direto do servidor proprio (Icecast via Funnel). Sem proxy:
  // o audio nao pede CORS (sem crossOrigin), entao o navegador toca direto.
  const sourceUrl = STREAM_HTTP_URL;

  useEffect(() => {
    eqStatusRef.current = eqStatus;
  }, [eqStatus]);

  // Mantém as referências de preset/volume/mudo para uso dentro dos
  // callbacks de áudio (que rodam fora do ciclo de render).
  useEffect(() => {
    presetRef.current = audioSetup?.preset ?? presetRef.current;
  }, [audioSetup?.preset]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  const updateSetupPrefs = useCallback(
    (partial: Partial<AudioSetupPrefs>) => {
      setAudioSetup((prev) => {
        const next: AudioSetupPrefs = {
          ...DEFAULT_PREFS,
          ...(prev ?? {}),
          ...partial,
          v: 1,
          status: partial.status ?? prev?.status ?? 'completed',
          updatedAt: Date.now(),
        };
        saveAudioSetup(next);
        return next;
      });
    },
    [],
  );

  const dismissSetup = useCallback(() => {
    updateSetupPrefs({ status: 'dismissed' });
    setSetupOpen(false);
  }, [updateSetupPrefs]);

  const openSetup = useCallback((step: SetupStep = 'device') => {
    setSetupStartStep(step);
    setSetupOpen(true);
  }, []);

  const closeSetup = useCallback(() => setSetupOpen(false), []);

  // Initialise the audio element once.
  useEffect(() => {
    const audio = new Audio();
    audio.preload = 'none';
    // Sem crossOrigin: o Icecast nao manda CORS e o navegador bloquearia
    // o audio se pedissemos. Playback direto nao precisa de CORS.
    // (O crossOrigin só entra se a sonda do equalizador confirmar que
    // o servidor passou a enviar Access-Control-Allow-Origin.)
    audio.removeAttribute('crossorigin');
    audioRef.current = audio;

    const armStallWatchdog = () => {
      if (!wantPlay.current) return;
      if (stallTimer.current) clearTimeout(stallTimer.current);
      stallTimer.current = setTimeout(() => {
        if (wantPlay.current) scheduleReconnect(true);
      }, STALL_WATCHDOG_MS);
    };
    const onPlaying = () => {
      retryCount.current = 0;
      if (stallTimer.current) clearTimeout(stallTimer.current);
      setStatus('playing');
    };
    const onPause = () => setStatus((s) => (s === 'playing' ? 'paused' : s));
    const onWaiting = () => {
      setStatus((s) => (s === 'playing' || s === 'connecting' ? 'connecting' : s));
      armStallWatchdog();
    };
    const onError = () => {
      // Falha transitória não vira OFFLINE na tela: segue
      // "Conectando…" enquanto houver tentativa de reconexão.
      if (wantPlay.current) {
        setStatus('connecting');
        scheduleReconnect(true);
      }
    };
    const onStalled = () => {
      setStatus((s) => (s === 'playing' ? 'connecting' : s));
      armStallWatchdog();
    };
    const onAbort = () => {
      setStatus((s) => (s === 'playing' ? 'paused' : s));
    };

    audio.addEventListener('playing', onPlaying);
    audio.addEventListener('pause', onPause);
    audio.addEventListener('waiting', onWaiting);
    audio.addEventListener('stalled', onStalled);
    audio.addEventListener('error', onError);
    audio.addEventListener('abort', onAbort);

    return () => {
      audio.removeEventListener('playing', onPlaying);
      audio.removeEventListener('pause', onPause);
      audio.removeEventListener('waiting', onWaiting);
      audio.removeEventListener('stalled', onStalled);
      audio.removeEventListener('error', onError);
      audio.removeEventListener('abort', onAbort);
      audio.pause();
      audio.src = '';
      audioRef.current = null;
      if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
      if (stallTimer.current) clearTimeout(stallTimer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Fecha o AudioContext ao desmontar (a cadeia morre junto).
  useEffect(() => {
    return () => {
      const ctx = audioCtxRef.current;
      if (ctx && ctx.state !== 'closed') void ctx.close().catch(() => undefined);
      audioCtxRef.current = null;
      sourceNodeRef.current = null;
      sourceElementRef.current = null;
    };
  }, []);

  function applyPresetGains(presetId: PresetId) {
    const ctx = audioCtxRef.current;
    const filters = filtersRef.current;
    const makeup = makeupGainRef.current;
    if (!ctx || filters.length !== EQ_BANDS.length || !makeup) return;
    const preset = getPreset(presetId);
    const now = ctx.currentTime;
    // Rampa suave (50 ms): trocar de preset não reinicia o stream
    // nem dá clique no áudio. O EQ pessoal da calibração soma por
    // cima do preset, com teto total de ±12 dB por banda — e nunca
    // acima do teto de proteção da banda (falante sofrendo: teto 0,
    // nenhum preset força a região que já sofre).
    filters.forEach((filter, i) => {
      const teto = personalTetosRef.current?.[i];
      const limite = typeof teto === 'number' && Number.isFinite(teto) ? Math.min(12, teto) : 12;
      const total = Math.max(
        -12,
        Math.min(limite, preset.gainsDb[i] + (personalEqRef.current?.[i] ?? 0)),
      );
      filter.gain.setTargetAtTime(total, now, 0.05);
    });
    makeup.gain.setTargetAtTime(Math.pow(10, preset.makeupDb / 20), now, 0.05);
  }

  function aplicarGuardaPicos(ativo: boolean) {
    const compressor = compressorRef.current;
    if (!compressor) return;
    const ctx = audioCtxRef.current;
    const agora = ctx ? ctx.currentTime : 0;
    const rampa = (param: AudioParam, valor: number) => {
      if (ctx) param.setTargetAtTime(valor, agora, 0.03);
      else param.value = valor;
    };
    if (ativo) {
      // Guarda reforçada: compressor rápido + teto rígido de −3 dB
      // no WaveShaper (0,708 = −3 dB). O compressor sozinho não
      // segura −3 dB para entradas quentes (ratio finito, knee e
      // ataque sem lookahead) — o teto é quem garante.
      rampa(compressor.threshold, -3);
      rampa(compressor.knee, 0);
      rampa(compressor.ratio, 20);
      rampa(compressor.attack, 0.001);
      rampa(compressor.release, 0.2);
      if (tetoRef.current) {
        tetoRef.current.curve = curvaTeto(0.708);
        tetoRef.current.oversample = '4x';
      }
    } else {
      // Comportamento original: só segura o reforço dos presets,
      // sem teto rígido (curva identidade).
      rampa(compressor.threshold, -14);
      rampa(compressor.knee, 24);
      rampa(compressor.ratio, 12);
      rampa(compressor.attack, 0.003);
      rampa(compressor.release, 0.25);
      if (tetoRef.current) {
        tetoRef.current.curve = curvaTeto(1);
        tetoRef.current.oversample = 'none';
      }
    }
  }

  const setGuardaPicos = useCallback((ativo: boolean) => {
    guardaRef.current = ativo;
    setGuardaPicosState(ativo);
    try {
      window.localStorage.setItem(GUARDA_PICOS_KEY, ativo ? 'on' : 'off');
    } catch {
      /* sem persistência: vale só nesta sessão */
    }
    aplicarGuardaPicos(ativo);
  }, []);

  const setPersonalEq = useCallback(
    (ganhosDb: number[] | null, tetosDb?: number[] | null) => {
      // Entrada inválida (NaN, tamanho errado) é ignorada sem apagar
      // a calibração salva; só null explícito remove.
      if (ganhosDb !== null) {
        const valido =
          ganhosDb.length === EQ_BANDS.length &&
          ganhosDb.every((g) => Number.isFinite(g));
        if (!valido) return;
      }
      const limpo = ganhosDb
        ? ganhosDb.map((g) => Math.max(-6, Math.min(6, g)))
        : null;
      const tetos =
        limpo &&
        tetosDb &&
        tetosDb.length === EQ_BANDS.length &&
        tetosDb.every((t) => Number.isFinite(t))
          ? tetosDb.map((t) => Math.max(-12, Math.min(12, t)))
          : null;
      personalEqRef.current = limpo;
      personalTetosRef.current = tetos;
      setPersonalEqState(limpo);
      try {
        if (limpo) {
          window.localStorage.setItem(
            EQ_PERSONAL_KEY,
            JSON.stringify({ gainsDb: limpo, tetosDb: tetos, updatedAt: Date.now() }),
          );
        } else {
          window.localStorage.removeItem(EQ_PERSONAL_KEY);
        }
      } catch {
        /* sem persistência: vale só nesta sessão */
      }
      applyPresetGains(presetRef.current);
    },
    [],
  );

  const getPeakInfo = useCallback(() => {
    const pre = analyserPreRef.current;
    const post = analyserRef.current;
    if (!pre || !post) return null;
    const bufPre = new Float32Array(pre.fftSize);
    const bufPost = new Float32Array(post.fftSize);
    pre.getFloatTimeDomainData(bufPre);
    post.getFloatTimeDomainData(bufPost);
    // Redução real do compressor (dB, ≤ 0): é ela que diz quando o
    // limitador está cortando — pico amostrado não conta cortes.
    const reducaoDb = compressorRef.current?.reduction ?? 0;
    return { fonte: medirPicos(bufPre), saida: medirPicos(bufPost), reducaoDb };
  }, []);

  const getSpectrumBands = useCallback((nBandas = 24) => {
    const analyser = analyserRef.current;
    const ctx = audioCtxRef.current;
    if (!analyser || !ctx) return null;
    const data = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(data);
    return bandasLog(data, ctx.sampleRate, analyser.fftSize, nBandas);
  }, []);

  function syncVolumeToGraph() {
    const ctx = audioCtxRef.current;
    const gain = volumeGainRef.current;
    if (!ctx || !gain) return;
    const target = mutedRef.current ? 0 : volumeRef.current;
    gain.gain.setTargetAtTime(target, ctx.currentTime, 0.03);
  }

  // Keep volume / muted in sync with the element (ou com a cadeia
  // WebAudio quando o equalizador está ativo: aí o elemento fica em
  // volume 1 e quem manda é o GainNode, para o volume funcionar
  // igual nos dois modos).
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (eqStatus === 'ready' && volumeGainRef.current) {
      audio.volume = 1;
      audio.muted = false;
      syncVolumeToGraph();
    } else {
      audio.volume = volume;
      audio.muted = muted;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [volume, muted, eqStatus]);

  /**
   * Sonda de CORS: um fetch em modo "cors" só resolve se o servidor
   * enviar Access-Control-Allow-Origin. Sem isso, um
   * MediaElementSource tocaria silêncio (áudio "contaminado"), por
   * isso a cadeia nunca é ligada sem a sonda confirmar.
   */
  async function probeStreamCors(): Promise<boolean> {
    try {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 6000);
      const res = await fetch(sourceUrl, {
        mode: 'cors',
        cache: 'no-store',
        signal: ctrl.signal,
      });
      clearTimeout(timer);
      try {
        await res.body?.cancel();
      } catch {
        /* corpo já encerrado */
      }
      ctrl.abort();
      return res.ok;
    } catch {
      return false;
    }
  }

  function buildEqGraph(audio: HTMLAudioElement): boolean {
    try {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return false;

      let ctx = audioCtxRef.current;
      if (!ctx) {
        ctx = new AC();
        audioCtxRef.current = ctx;
      }

      // Um MediaElementSource por elemento: se o elemento trocou
      // (remontagem), cria a fonte nova e aposenta a antiga.
      if (sourceElementRef.current !== audio) {
        const old = sourceNodeRef.current;
        if (old) {
          try {
            old.disconnect();
          } catch {
            /* já desconectada */
          }
        }
        sourceNodeRef.current = ctx.createMediaElementSource(audio);
        sourceElementRef.current = audio;
      }
      const source = sourceNodeRef.current;
      if (!source) return false;

      if (filtersRef.current.length !== EQ_BANDS.length) {
        const filters = EQ_BANDS.map((band) => {
          const filter = ctx.createBiquadFilter();
          filter.type = band.type;
          filter.frequency.value = band.frequency;
          if (band.q) filter.Q.value = band.q;
          filter.gain.value = 0;
          return filter;
        });
        // Limitador de segurança: segura picos quando o preset
        // reforça graves/brilho, para não distorcer. Com a guarda
        // de picos ativa (mapa acústico), vira limitador de verdade:
        // teto em −3 dB para proteger ouvido e falante de transientes.
        const compressor = ctx.createDynamicsCompressor();
        // Teto rígido de −3 dB (guarda ativa): o WaveShaper segura
        // o que o compressor, com ratio finito, deixaria passar.
        const teto = ctx.createWaveShaper();
        const makeup = ctx.createGain();
        const volumeGain = ctx.createGain();
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 2048;
        // Analisador pré-limitador: mede o pico que o limitador
        // realmente recebe (depois do EQ, não na fonte crua). O
        // ganho zero para a saída garante processamento também no
        // Safari/iOS, que pode ignorar analisador fora do grafo.
        const analyserPre = ctx.createAnalyser();
        analyserPre.fftSize = 2048;
        const silencioPre = ctx.createGain();
        silencioPre.gain.value = 0;
        analyserPre.connect(silencioPre);
        silencioPre.connect(ctx.destination);

        // Proteção de falante (Julio, 2026-12-20): corta o subgrave
        // abaixo de 45 Hz — é ele que faz o cone excursionar e
        // "estourar" o falante em quarto fechado, sem som audível.
        const protegeFalante = ctx.createBiquadFilter();
        protegeFalante.type = 'highpass';
        protegeFalante.frequency.value = 45;
        protegeFalante.Q.value = 0.7;
        let node: AudioNode = source;
        node.connect(protegeFalante);
        node = protegeFalante;
        for (const filter of filters) {
          node.connect(filter);
          node = filter;
        }
        node.connect(analyserPre);
        node.connect(compressor);
        compressor.connect(teto);
        teto.connect(makeup);
        makeup.connect(volumeGain);
        volumeGain.connect(analyser);
        analyser.connect(ctx.destination);

        filtersRef.current = filters;
        makeupGainRef.current = makeup;
        volumeGainRef.current = volumeGain;
        analyserRef.current = analyser;
        compressorRef.current = compressor;
        tetoRef.current = teto;
        analyserPreRef.current = analyserPre;
        aplicarGuardaPicos(guardaRef.current);
      } else {
        // Cadeia já existia (elemento trocou): religa a fonte nova.
        source.connect(filtersRef.current[0]);
      }

      applyPresetGains(presetRef.current);
      syncVolumeToGraph();
      return true;
    } catch {
      return false;
    }
  }

  const ensureEq = useCallback((): Promise<EqStatus> => {
    if (eqStatusRef.current === 'ready') {
      const ctx = audioCtxRef.current;
      if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
      return Promise.resolve('ready');
    }
    if (eqProbeRef.current) return eqProbeRef.current;

    const probe = (async (): Promise<EqStatus> => {
      setEqStatus('probing');
      const audio = audioRef.current;
      if (!audio) {
        setEqStatus('error');
        return 'error';
      }
      const corsOk = await probeStreamCors();
      if (!corsOk) {
        setEqStatus('unavailable');
        return 'unavailable';
      }
      // Com CORS confirmado, o elemento passa a carregar em modo
      // CORS (obrigatório para o MediaElementSource não silenciar).
      // Se já havia fonte carregada sem CORS, recarrega uma única
      // vez — reconexão breve, só neste momento.
      const hadSource = Boolean(audio.src);
      audio.crossOrigin = 'anonymous';
      const built = buildEqGraph(audio);
      if (!built) {
        setEqStatus('error');
        return 'error';
      }
      const ctx = audioCtxRef.current;
      if (ctx && ctx.state === 'suspended') {
        await ctx.resume().catch(() => undefined);
      }
      if (hadSource) doPlay(true);
      setEqStatus('ready');
      return 'ready';
    })();

    eqProbeRef.current = probe.finally(() => {
      eqProbeRef.current = null;
    });
    return eqProbeRef.current;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const applyPreset = useCallback(
    (preset: PresetId) => {
      presetRef.current = preset;
      registrarPresetRotina(preset);
      updateSetupPrefs({ preset });
      applyPresetGains(preset);
      if (preset !== 'equilibrado') void ensureEq();
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateSetupPrefs, ensureEq],
  );

  const applyDevice = useCallback(
    (device: DeviceId) => {
      const option = getDevice(device);
      if (!option) return;
      setVolumeState(option.volume);
      presetRef.current = option.preset;
      updateSetupPrefs({
        device,
        volume: option.volume,
        preset: option.preset,
      });
      applyPresetGains(option.preset);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [updateSetupPrefs],
  );

  const setNotificationChoice = useCallback(
    (choice: NotificationChoice) => {
      updateSetupPrefs({ notifications: choice });
    },
    [updateSetupPrefs],
  );

  function scheduleReconnect(force = false) {
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    if (retryCount.current >= OFFLINE_AFTER_RETRIES) {
      // Só agora, com as tentativas esgotadas, a falha é real:
      // aí sim a tela pode mostrar OFFLINE / erro de conexão.
      if (wantPlay.current) setStatus('error');
      return;
    }
    reconnectTimer.current = setTimeout(() => {
      retryCount.current += 1;
      doPlay(force);
    }, RECONNECT_DELAY);
  }

  function doPlay(force = false) {
    const audio = audioRef.current;
    if (!audio) return;

    // Re-arm the source on each play attempt so a dropped connection reconnects cleanly.
    // force=true tambem recarrega a fonte: numa conexao pendurada, so chamar
    // play() de novo nao reconecta — e preciso load() para abrir outra.
    const url = sourceUrl;
    if (force || !audio.src || audio.src === '' || audio.src === window.location.href) {
      audio.src = url;
      audio.load();
    } else if (audio.src !== url) {
      audio.src = url;
    }

    setStatus('connecting');
    audio.play().catch((err: unknown) => {
      // AbortError = play interrompido por load()/pause() — não é
      // falha de conexão e nunca deve piscar OFFLINE.
      if (err instanceof DOMException && err.name === 'AbortError') return;
      if (wantPlay.current) {
        setStatus('connecting');
        scheduleReconnect(true);
      }
    });
  }

  function play() {
    // Gesto do ouvinte: é o momento permitido para criar/retomar o
    // AudioContext. Quem já configurou um preset volta a ouvi-lo
    // automaticamente (se o servidor liberar o CORS).
    if (presetRef.current !== 'equilibrado') void ensureEq();
    // Equalização Ativa autônoma (Julio, 2026-12-20): na entrada,
    // com consentimento salvo, o Musinho ouve o ambiente por ~8s
    // usando a própria música e replica a curva do estúdio.
    if (!eqAtivaTentadaRef.current) {
      eqAtivaTentadaRef.current = true;
      // Bloquinho do Musinho: se já existe calibração deste ouvinte,
      // ela entra em uso na hora, antes de qualquer medição nova.
      const existente = calibracaoExistente();
      const eqLink = (() => { try { return new URLSearchParams(window.location.search).get('eq'); } catch { return null; } })();
      if (eqLink) {
        const ganhos = eqLink.split(',').map((v) => Math.max(-6, Math.min(6, Number(v) || 0)));
        if (ganhos.length === 6) setPersonalEq(ganhos);
      } else if (existente) setPersonalEq(existente.ganhos);
      window.setTimeout(() => {
        void calibrarAmbienteAutonomo({
          espectroStream: () => getSpectrumBands(24),
          aplicar: (ganhos) => setPersonalEq(ganhos),
          volumeAudivel: () => !mutedRef.current && volumeRef.current > 0.05,
        });
      }, 4000);
    }
    const ctx = audioCtxRef.current;
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    if (status === 'playing') return;
    wantPlay.current = true;
    retryCount.current = 0;
    doPlay();
  }

  function pause() {
    const audio = audioRef.current;
    if (!audio) return;
    wantPlay.current = false;
    if (reconnectTimer.current) clearTimeout(reconnectTimer.current);
    if (stallTimer.current) clearTimeout(stallTimer.current);
    audio.pause();
    setStatus('paused');
  }

  function toggle() {
    if (status === 'playing') pause();
    else play();
  }

  function setVolume(v: number) {
    const next = Math.min(1, Math.max(0, v));
    setVolumeState(next);
    if (v > 0 && muted) setMuted(false);
    // Rotina: registra o volume que o ouvinte deixou tocando
    // (amostra 3s depois de parar de mexer — sem rajada).
    if (rotinaTimer.current) clearTimeout(rotinaTimer.current);
    rotinaTimer.current = setTimeout(() => registrarVolumeRotina(next), 3000);
    // Só persiste o volume se a configuração já existe: gravar
    // antes criaria o registro e o cartão de primeira visita
    // nunca apareceria.
    setAudioSetup((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, volume: next, updatedAt: Date.now() };
      saveAudioSetup(updated);
      return updated;
    });
  }

  function toggleMute() {
    setMuted((m) => !m);
  }

  function retry() {
    wantPlay.current = true;
    retryCount.current = 0;
    doPlay(true);
  }

  // Gancho de diagnóstico/teste: permite conferir ganhos e energia
  // por banda da cadeia WebAudio sem interferir na reprodução.
  useEffect(() => {
    const w = window as unknown as Record<string, unknown>;
    w.__tatuapeAudio = {
      getEqStatus: () => eqStatusRef.current,
      getGainsDb: () => filtersRef.current.map((f) => f.gain.value),
      getBandEnergy: () => {
        const analyser = analyserRef.current;
        const ctx = audioCtxRef.current;
        if (!analyser || !ctx) return null;
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(data);
        const binHz = ctx.sampleRate / analyser.fftSize;
        const band = (from: number, to: number) => {
          const a = Math.max(0, Math.floor(from / binHz));
          const b = Math.min(data.length - 1, Math.ceil(to / binHz));
          let sum = 0;
          let n = 0;
          for (let i = a; i <= b; i += 1) {
            sum += data[i];
            n += 1;
          }
          return n ? sum / n : 0;
        };
        return {
          low: band(40, 180),
          mid: band(400, 1200),
          presence: band(2000, 4500),
          high: band(7000, 12000),
        };
      },
    };
    return () => {
      delete w.__tatuapeAudio;
    };
  }, []);

  const getBandEnergy = useCallback(() => {
    const analyser = analyserRef.current;
    const ctx = audioCtxRef.current;
    if (!analyser || !ctx) return null;
    const data = new Uint8Array(analyser.frequencyBinCount);
    analyser.getByteFrequencyData(data);
    const binHz = ctx.sampleRate / analyser.fftSize;
    const band = (from: number, to: number) => {
      const a = Math.max(0, Math.floor(from / binHz));
      const b = Math.min(data.length - 1, Math.ceil(to / binHz));
      let sum = 0;
      let n = 0;
      for (let i = a; i <= b; i += 1) {
        sum += data[i];
        n += 1;
      }
      return n ? sum / n : 0;
    };
    return {
      low: band(40, 180),
      mid: band(400, 1200),
      presence: band(2000, 4500),
      high: band(7000, 12000),
    };
  }, []);

  const value: PlayerState = useMemo(
    () => ({
      status,
      volume,
      muted,
      play,
      pause,
      toggle,
      setVolume,
      toggleMute,
      retry,
      audioSetup,
      setupOpen,
      setupStartStep,
      openSetup,
      closeSetup,
      dismissSetup,
      updateSetupPrefs,
      applyDevice,
      applyPreset,
      setNotificationChoice,
      eqStatus,
      ensureEq,
      getBandEnergy,
      getPeakInfo,
      getSpectrumBands,
      guardaPicos,
      setGuardaPicos,
      personalEq,
      setPersonalEq,
    }),
    // play/pause/toggle/setVolume/toggleMute/retry são recriadas a
    // cada render (como no código original); o memo aqui só evita
    // recriar o objeto quando nada relevante mudou.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      status,
      volume,
      muted,
      audioSetup,
      setupOpen,
      setupStartStep,
      eqStatus,
      openSetup,
      closeSetup,
      dismissSetup,
      updateSetupPrefs,
      applyDevice,
      applyPreset,
      setNotificationChoice,
      ensureEq,
      guardaPicos,
      personalEq,
    ],
  );

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>;
}

export function usePlayer(): PlayerState {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error('usePlayer must be used within a PlayerProvider');
  return ctx;
}
