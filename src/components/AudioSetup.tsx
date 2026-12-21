import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Car,
  Check,
  ChevronLeft,
  Headphones,
  Pause,
  Play,
  RotateCw,
  SlidersHorizontal,
  Smartphone,
  Speaker,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePlayer, type SetupStep } from '@/context/PlayerContext';
import {
  DEVICE_OPTIONS,
  EQ_PRESETS,
  getDevice,
  type DeviceId,
} from '@/lib/audioSetup';
import LeadCaptureStep, {
  leadsJaVisto,
  ConsentStep,
  consentDecidido,
  registrarConsentimento,
} from './LeadCaptureStep';

const DEVICE_ICONS: Record<DeviceId, typeof Headphones> = {
  fone: Headphones,
  celular: Smartphone,
  caixa: Speaker,
  'tv-carro': Car,
};

const STEP_LABEL: Record<Exclude<SetupStep, 'welcome' | 'done'>, string> = {
  device: 'Passo 1 de 3 — seu aparelho',
  sound: 'Passo 2 de 3 — ajuste do som',
  notify: 'Passo 3 de 3 — avisos (opcional)',
};

/**
 * Configuração de som da primeira visita + reconfiguração pelo
 * botão "Ajustar som".
 *
 * É um overlay separado (position: fixed): nunca empurra nem
 * redimensiona a barra fixa do player, que continua travada no
 * tamanho dela atrás do fundo escurecido.
 */
export default function AudioSetup() {
  const {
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
    status,
    volume,
    muted,
    toggle,
    setVolume,
    toggleMute,
    play,
    calibrateRoom,
    openEmission,
  } = usePlayer();

  type LocalStep = SetupStep | 'leads' | 'consent';
  const [step, setStep] = useState<LocalStep>('welcome');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const autoShownRef = useRef(false);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);

  // Primeira visita: sem registro salvo, o cartão de boas-vindas
  // aparece uma única vez (pequena espera para a página assentar).
  // Quem já configurou o som antes do cartão de leads existir também
  // vê o cartão (Julio, 2026-12-19 19:56: ele abriu e não viu).
  useEffect(() => {
    if (autoShownRef.current) return;
    if (audioSetup && leadsJaVisto() && consentDecidido()) return;
    autoShownRef.current = true;
    const id = setTimeout(() => openSetup('welcome'), 900);
    return () => clearTimeout(id);
  }, [audioSetup, openSetup]);

  // Ao abrir, começa no passo pedido (boas-vindas na primeira vez;
  // passo 1 ao reconfigurar pelo botão "Ajustar som").
  useEffect(() => {
    if (setupOpen) {
      // Ordem da primeira visita: leads → consentimento → setup.
      if (setupStartStep === 'welcome' && !leadsJaVisto()) {
        setStep('leads');
      } else if (setupStartStep === 'welcome' && !consentDecidido()) {
        setStep('consent');
      } else {
        setStep(setupStartStep);
      }
    }
  }, [setupOpen, setupStartStep, audioSetup]);

  const avancarAposLeads = () => {
    if (!consentDecidido()) setStep('consent');
    else if (audioSetup) closeSetup();
    else setStep('welcome');
  };
  const avancarAposConsent = () => {
    if (audioSetup) closeSetup();
    else setStep('welcome');
  };

  // Trava a rolagem da página enquanto o cartão está aberto e
  // devolve o foco ao botão principal a cada passo.
  useEffect(() => {
    if (!setupOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const focusId = setTimeout(() => primaryBtnRef.current?.focus(), 60);
    return () => {
      document.body.style.overflow = previousOverflow;
      clearTimeout(focusId);
    };
  }, [setupOpen, step]);

  // No passo do som, sonda o equalizador (gesto do ouvinte já
  // aconteceu: ele clicou para chegar aqui).
  useEffect(() => {
    if (setupOpen && step === 'sound') void ensureEq();
  }, [setupOpen, step, ensureEq]);

  if (!setupOpen) return null;

  const device = getDevice(audioSetup?.device ?? null);
  const presetId = audioSetup?.preset ?? 'equilibrado';
  const isPlaying = status === 'playing';
  const isConnecting = status === 'connecting';
  const notificationsSupported = typeof window !== 'undefined' && 'Notification' in window;
  const notificationPermission = notificationsSupported
    ? Notification.permission
    : 'unsupported';

  function handleClose() {
    // Fechar no cartão de leads avança para o consentimento; fechar no
    // consentimento vale como "Não permitir" (nunca consentimento calado).
    if (step === 'leads') { avancarAposLeads(); return; }
    if (step === 'consent') { registrarConsentimento(false); avancarAposConsent(); return; }
    // Fechar nas boas-vindas = "Agora não". Fechar no meio da
    // configuração guarda o que já foi ajustado (aplica na hora).
    if (step === 'welcome') dismissSetup();
    else closeSetup();
  }

  function handleStart() {
    setStep('device');
  }

  function handleDevice(id: DeviceId) {
    applyDevice(id);
    setStep('sound');
  }

  async function handleEnableNotifications() {
    if (!notificationsSupported) {
      setNotificationChoice('unsupported');
      setStep('done');
      return;
    }
    setNotifyBusy(true);
    try {
      const result = await Notification.requestPermission();
      setNotificationChoice(result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'skipped');
      if (result === 'granted') {
        try {
          new Notification('Rádio Tatuapé FM', {
            body: 'Avisos ativados! Você será avisado das novidades da rádio.',
          });
        } catch {
          // Alguns navegadores só mostram avisos via service worker;
          // a permissão já ficou registrada mesmo assim.
        }
      }
    } catch {
      setNotificationChoice('skipped');
    } finally {
      setNotifyBusy(false);
      setStep('done');
    }
  }

  function handleSkipNotifications() {
    setNotificationChoice(notificationsSupported ? 'skipped' : 'unsupported');
    setStep('done');
  }

  function handleFinish() {
    updateSetupPrefs({ status: 'completed' });
    closeSetup();
    play();
  }

  const eqNote =
    eqStatus === 'probing' ? (
      <p className="flex items-center gap-2 font-condensed text-sm text-white/60">
        <RotateCw className="h-4 w-4 animate-spin text-rock-gold" />
        Verificando o equalizador…
      </p>
    ) : eqStatus === 'ready' ? (
      <p className="flex items-center gap-2 font-condensed text-sm text-emerald-300">
        <Check className="h-4 w-4" />
        Equalizador ativo: troque os presets e ouça a diferença na hora.
      </p>
    ) : eqStatus === 'unavailable' ? (
      <p className="rounded-xl border border-rock-gold/40 bg-rock-gold/10 px-3 py-2 font-condensed text-sm leading-snug text-rock-gold">
        O equalizador ainda não pode atuar nesta transmissão: o servidor da
        rádio precisa liberar o acesso ao áudio (CORS). Seu volume e seu
        aparelho já funcionam e ficam salvos — o preset escolhido entra em
        ação automaticamente assim que o servidor liberar.
      </p>
    ) : eqStatus === 'error' ? (
      <p className="rounded-xl border border-rock-gold/40 bg-rock-gold/10 px-3 py-2 font-condensed text-sm leading-snug text-rock-gold">
        Este navegador não oferece equalizador WebAudio. O volume continua
        funcionando normalmente.
      </p>
    ) : null;

  return (
    <div
      className="fixed inset-0 z-[70] overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Configuração de som da Rádio Tatuapé FM"
      data-testid="audio-setup"
      onKeyDown={(e) => {
        if (e.key === 'Escape') handleClose();
      }}
    >
      <div
        className="fixed inset-0 bg-rock-black/80 backdrop-blur-md"
        onClick={handleClose}
        aria-hidden="true"
      />

      <div className="relative z-10 flex min-h-full items-center justify-center p-3 sm:p-4">
        <div className="max-h-[calc(100dvh-1.5rem)] w-full max-w-md animate-fadeUp overflow-y-auto rounded-3xl border border-rock-red/30 bg-gradient-to-b from-rock-steel via-rock-graphite to-rock-black shadow-[0_0_60px_rgba(225,6,0,0.25),0_20px_50px_rgba(0,0,0,0.8)] sm:max-h-[calc(100dvh-2rem)]">
          {/* Faixa superior anos 80 */}
          <div className="h-1.5 bg-gradient-to-r from-rock-red via-rock-ember to-rock-gold" />

          <div className="relative p-5 sm:p-6">
            <button
              onClick={handleClose}
              aria-label="Fechar configuração de som"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-rock-black/60 text-white/70 transition hover:text-rock-red"
            >
              <X className="h-4 w-4" />
            </button>

            {step !== 'welcome' && step !== 'done' && step !== 'leads' && step !== 'consent' && (
              <p className="section-eyebrow pr-10">{STEP_LABEL[step]}</p>
            )}

            {step === 'leads' && (
              <LeadCaptureStep onDone={avancarAposLeads} />
            )}

            {step === 'consent' && (
              <ConsentStep onDone={avancarAposConsent} />
            )}

            {step === 'welcome' && (
              <div data-testid="audio-setup-welcome" className="text-center">
                <img
                  src={import.meta.env.BASE_URL + 'logo_site_radio_tatuape_fm_.png'}
                  alt="Logo da Rádio Tatuapé FM"
                  className="mx-auto h-14 w-14 rounded-full border-2 border-rock-red/50 object-contain shadow-glow sm:h-20 sm:w-20"
                />
                <h2 className="mt-4 font-display text-3xl tracking-wide text-white sm:text-4xl">
                  Bem-vindo à Rádio Tatuapé FM!
                </h2>
                <p className="mt-3 font-condensed text-lg leading-snug text-white/75">
                  Quer configurar o som para a melhor experiência?
                </p>
                <p className="mt-2 text-sm leading-relaxed text-white/55">
                  Leva menos de um minuto: seu aparelho, o volume, a
                  equalização e os avisos. Fica salvo neste navegador para
                  as próximas visitas.
                </p>
                <p className="mx-auto mt-4 max-w-sm rounded-xl border border-yellow-400/40 bg-yellow-400/10 px-4 py-3 text-sm leading-relaxed text-yellow-100">
                  🎧 Para seu melhor <strong>prazer auditivo</strong>, usamos{' '}
                  <strong>inteligência artificial</strong> na calibração do
                  som — frequências agradáveis, sem excesso.
                  <br />
                  <span className="text-xs text-white/60">
                    Rádio Tatuapé FM, criada por Julio Cesar Campos Machado
                  </span>
                </p>
                <div className="mt-6 flex flex-col gap-3">
                  <button
                    ref={primaryBtnRef}
                    onClick={handleStart}
                    className="btn-rock-primary w-full"
                    data-testid="setup-start"
                  >
                    <SlidersHorizontal className="h-5 w-5" />
                    Configurar meu som
                  </button>
                  <button
                    onClick={dismissSetup}
                    className="btn-rock-ghost w-full"
                    data-testid="setup-dismiss"
                  >
                    Agora não
                  </button>
                </div>
                <p className="mt-4 text-xs text-white/40">
                  Você pode mudar depois no botão “Ajustar som” do player.
                </p>
              </div>
            )}

            {step === 'device' && (
              <div data-testid="audio-setup-device">
                <h2 className="mt-2 font-display text-3xl tracking-wide text-white">
                  Como você vai ouvir?
                </h2>
                <p className="mt-2 text-sm text-white/55">
                  A gente sugere volume e equalização para o seu aparelho —
                  você ajusta fino no passo seguinte.
                </p>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  {DEVICE_OPTIONS.map((option) => {
                    const Icon = DEVICE_ICONS[option.id];
                    const selected = audioSetup?.device === option.id;
                    return (
                      <button
                        key={option.id}
                        ref={selected ? primaryBtnRef : undefined}
                        onClick={() => handleDevice(option.id)}
                        aria-pressed={selected}
                        data-testid={`device-${option.id}`}
                        className={`rounded-2xl border p-4 text-left transition ${
                          selected
                            ? 'border-rock-red bg-rock-red/15 shadow-glow'
                            : 'border-white/12 bg-rock-black/40 hover:border-rock-red/60 hover:bg-rock-steel'
                        }`}
                      >
                        <Icon className="h-7 w-7 text-rock-red" />
                        <span className="mt-2 block font-condensed text-base font-semibold uppercase tracking-wide text-white">
                          {option.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-white/50">
                          {option.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {step === 'sound' && (
              <div data-testid="audio-setup-sound">
                <h2 className="mt-2 font-display text-3xl tracking-wide text-white">
                  Ajuste com a rádio tocando
                </h2>
                {device && (
                  <p className="mt-2 text-sm leading-relaxed text-white/55">{device.tip}</p>
                )}

                <div className="mt-5 flex items-center gap-4 rounded-2xl border border-white/10 bg-rock-black/40 p-4">
                  <button
                    ref={primaryBtnRef}
                    onClick={toggle}
                    aria-label={isPlaying ? 'Pausar a rádio' : 'Ouvir a rádio'}
                    data-testid="setup-play"
                    className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rock-red-bright to-rock-red-dark text-white shadow-glow transition hover:scale-105 active:scale-95"
                  >
                    {isConnecting ? (
                      <RotateCw className="h-6 w-6 animate-spin" />
                    ) : isPlaying ? (
                      <Pause className="h-6 w-6" fill="currentColor" />
                    ) : (
                      <Play className="ml-0.5 h-6 w-6" fill="currentColor" />
                    )}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="font-condensed text-sm uppercase tracking-wider text-white/70">
                      {isPlaying
                        ? 'Tocando agora'
                        : isConnecting
                          ? 'Conectando…'
                          : 'Aperte o play para ouvir enquanto ajusta'}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <button
                        onClick={toggleMute}
                        aria-label={muted ? 'Ativar som' : 'Silenciar'}
                        className="shrink-0 text-white/70 transition hover:text-rock-red"
                      >
                        {muted || volume === 0 ? (
                          <VolumeX className="h-5 w-5" />
                        ) : (
                          <Volume2 className="h-5 w-5" />
                        )}
                      </button>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        value={muted ? 0 : Math.round(volume * 100)}
                        onChange={(e) => setVolume(Number(e.target.value) / 100)}
                        aria-label="Volume"
                        data-testid="setup-volume"
                        className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full bg-rock-metal accent-rock-red"
                        style={{
                          background: `linear-gradient(to right, #e10600 ${
                            (muted ? 0 : volume) * 100
                          }%, #2a2a2a ${(muted ? 0 : volume) * 100}%)`,
                        }}
                      />
                      <span className="w-10 shrink-0 text-right font-condensed text-sm text-white/60">
                        {muted ? 'Mudo' : `${Math.round(volume * 100)}%`}
                      </span>
                    </div>
                  </div>
                </div>

                <p className="mt-5 font-condensed text-sm uppercase tracking-[0.2em] text-white/50">
                  Equalização
                </p>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {EQ_PRESETS.map((preset) => {
                    const selected = presetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        onClick={() => applyPreset(preset.id)}
                        aria-pressed={selected}
                        data-testid={`preset-${preset.id}`}
                        className={`rounded-2xl border p-3.5 text-left transition ${
                          selected
                            ? 'border-rock-red bg-rock-red/15 shadow-glow'
                            : 'border-white/12 bg-rock-black/40 hover:border-rock-red/60 hover:bg-rock-steel'
                        }`}
                      >
                        <span className="flex items-center justify-between gap-2 font-condensed text-base font-semibold uppercase tracking-wide text-white">
                          {preset.label}
                          {selected && <Check className="h-4 w-4 shrink-0 text-rock-red" />}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-white/50">
                          {preset.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4">{eqNote}</div>

                <div className="mt-5 rounded-2xl border border-white/12 bg-rock-black/40 p-3.5">
                  <p className="font-condensed text-base font-semibold uppercase tracking-wide text-white">
                    Equalização Ativa
                  </p>
                  <p className="mt-0.5 text-xs leading-snug text-white/50">
                    Mede este ambiente em ~8 segundos e aplica uma correção
                    suave (limitada a ±6 dB por banda). O microfone abre só
                    durante a medição, nada sai do aparelho e a música não
                    para. A qualidade depende do microfone e do aparelho —
                    depois de calibrar, você alterna com/sem e ouve a prova.
                    Mudou de ambiente (casa → carro)? O site detecta e
                    oferece recalibrar, sem atrapalhar.
                  </p>
                  <button
                    type="button"
                    onClick={() => { closeSetup(); void calibrateRoom(); }}
                    className="mt-3 w-full rounded-xl border border-amber-400/60 px-3 py-2 text-sm font-bold text-amber-300 transition hover:bg-amber-400/10"
                  >
                    Recalibrar ambiente
                  </button>
                  <button
                    type="button"
                    onClick={() => { closeSetup(); openEmission(); }}
                    className="mt-2 w-full rounded-xl border border-white/25 px-3 py-2 text-sm font-bold text-white/85 transition hover:bg-white/10"
                  >
                    Painel de emissão
                  </button>
                  <p className="mt-1.5 text-[11px] leading-snug text-white/45">
                    Espectro ao vivo do que o site está enviando; durante a
                    calibração, mostra emissão × recepção por banda.
                  </p>
                </div>

                <div className="mt-6 flex items-center justify-between gap-3">
                  <button
                    onClick={() => setStep('device')}
                    className="flex items-center gap-1 font-condensed text-sm uppercase tracking-wider text-white/60 transition hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Voltar
                  </button>
                  <button
                    onClick={() => setStep('notify')}
                    className="btn-rock-primary"
                    data-testid="setup-to-notify"
                  >
                    Continuar
                  </button>
                </div>
              </div>
            )}

            {step === 'notify' && (
              <div data-testid="audio-setup-notify">
                <h2 className="mt-2 font-display text-3xl tracking-wide text-white">
                  Quer receber avisos?
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-white/60">
                  Com os avisos ativados, o navegador pode te mostrar uma
                  notificação quando houver novidade da rádio — por exemplo,
                  um bloco especial começando. É opcional, você pode
                  desativar quando quiser nas configurações do navegador, e
                  nada é enviado sem a sua permissão.
                </p>

                {notificationPermission === 'granted' ? (
                  <p className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-3 py-2 font-condensed text-sm text-emerald-300">
                    <Check className="h-4 w-4" />
                    Os avisos já estão ativados neste navegador.
                  </p>
                ) : notificationPermission === 'denied' ? (
                  <p className="mt-4 flex items-center gap-2 rounded-xl border border-rock-gold/40 bg-rock-gold/10 px-3 py-2 font-condensed text-sm leading-snug text-rock-gold">
                    <BellOff className="h-4 w-4 shrink-0" />
                    Os avisos estão bloqueados neste navegador. Para liberar,
                    use o cadeado ao lado do endereço do site.
                  </p>
                ) : null}

                <div className="mt-6 flex flex-col gap-3">
                  {notificationPermission === 'default' && (
                    <button
                      ref={primaryBtnRef}
                      onClick={handleEnableNotifications}
                      disabled={notifyBusy}
                      className="btn-rock-primary w-full disabled:opacity-60"
                      data-testid="notify-enable"
                    >
                      <Bell className="h-5 w-5" />
                      {notifyBusy ? 'Aguardando o navegador…' : 'Ativar avisos'}
                    </button>
                  )}
                  <button
                    ref={notificationPermission !== 'default' ? primaryBtnRef : undefined}
                    onClick={
                      notificationPermission === 'granted'
                        ? () => {
                            setNotificationChoice('granted');
                            setStep('done');
                          }
                        : handleSkipNotifications
                    }
                    className={
                      notificationPermission === 'default'
                        ? 'btn-rock-ghost w-full'
                        : 'btn-rock-primary w-full'
                    }
                    data-testid="notify-skip"
                  >
                    {notificationPermission === 'default' ? 'Pular por agora' : 'Continuar'}
                  </button>
                  <button
                    onClick={() => setStep('sound')}
                    className="flex items-center justify-center gap-1 font-condensed text-sm uppercase tracking-wider text-white/60 transition hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Voltar
                  </button>
                </div>
              </div>
            )}

            {step === 'done' && (
              <div data-testid="audio-setup-done" className="text-center">
                <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-rock-red/50 bg-rock-red/15 shadow-glow">
                  <Check className="h-8 w-8 text-rock-red" />
                </span>
                <h2 className="mt-4 font-display text-3xl tracking-wide text-white">
                  Som configurado!
                </h2>
                <ul className="mx-auto mt-4 max-w-xs space-y-1.5 text-left font-condensed text-base text-white/70">
                  <li>
                    Aparelho: <span className="text-white">{device?.label ?? 'Não escolhido'}</span>
                  </li>
                  <li>
                    Equalização:{' '}
                    <span className="text-white">
                      {EQ_PRESETS.find((p) => p.id === presetId)?.label}
                    </span>
                    {eqStatus === 'unavailable' && (
                      <span className="text-rock-gold"> (aguardando liberação do servidor)</span>
                    )}
                  </li>
                  <li>
                    Volume: <span className="text-white">{Math.round(volume * 100)}%</span>
                  </li>
                  <li>
                    Avisos:{' '}
                    <span className="text-white">
                      {audioSetup?.notifications === 'granted'
                        ? 'ativados'
                        : 'desativados'}
                    </span>
                  </li>
                </ul>
                <p className="mt-3 text-sm text-white/50">
                  Suas escolhas ficam salvas neste navegador. Para mudar,
                  use o botão “Ajustar som” no player.
                </p>
                <button
                  ref={primaryBtnRef}
                  onClick={handleFinish}
                  className="btn-rock-primary mt-6 w-full"
                  data-testid="setup-finish"
                >
                  <Play className="h-5 w-5" fill="currentColor" />
                  Começar a ouvir
                </button>
              </div>
            )}

            <p className="mt-6 border-t border-white/10 pt-4 text-center text-xs text-white/45">
              Rádio Tatuapé FM — criada por Julio Cesar Campos Machado
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
