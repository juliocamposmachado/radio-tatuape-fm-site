// Passo de captura de leads (primeira visita) — entra ANTES das
// boas-vindas da configuração de som. Envia para a API de leads da
// VM da rádio (origem "site-radio-primeira-visita") e marca a flag
// local para nunca mostrar de novo.
import { useState } from 'react';
import { Check, Mail, MessageCircle, X } from 'lucide-react';

export const LEADS_FLAG_KEY = 'tatuape-leads-visto-v1';
const LEADS_ENDPOINT =
  'https://muse-ubuntu-24-04-pc-q35-ich9-2009.tail271564.ts.net/api/leads';

export function leadsJaVisto(): boolean {
  try {
    return localStorage.getItem(LEADS_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

function marcarVisto() {
  try {
    localStorage.setItem(LEADS_FLAG_KEY, '1');
  } catch {
    // sem localStorage: o cartão pode reaparecer, sem quebrar nada
  }
}

export const CONSENT_KEY = 'tatuape-consent-interacoes-v1';
export const LEAD_EMAIL_KEY = 'tatuape-lead-email-v1';

export function consentDecidido(): boolean {
  try {
    const v = localStorage.getItem(CONSENT_KEY);
    return v === 'sim' || v === 'nao';
  } catch {
    return false;
  }
}

export function registrarConsentimento(permitiu: boolean) {
  try {
    localStorage.setItem(CONSENT_KEY, permitiu ? 'sim' : 'nao');
  } catch {
    // sem localStorage: vale só nesta visita
  }
  window.dispatchEvent(
    new CustomEvent('tatuape:consentimento', { detail: { permitiu } }),
  );
}

/**
 * Consentimento de gravação de interações (Julio, 2026-12-19 19:56):
 * pergunta clara, sem juridiquês. Sem consentimento, nenhuma
 * interação é registrada — só o áudio toca normal.
 */
export function ConsentStep({ onDone }: { onDone: () => void }) {
  const escolher = (permitiu: boolean) => {
    registrarConsentimento(permitiu);
    onDone();
  };
  return (
    <div data-testid="consent-step" className="text-center">
      <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-rock-red/50 bg-rock-red/15 shadow-glow">
        <Check className="h-8 w-8 text-rock-red" />
      </span>
      <h3 className="mt-4 font-display text-2xl uppercase tracking-wide text-white">
        Posso registrar suas interações?
      </h3>
      <p className="mt-2 text-sm leading-relaxed text-white/70">
        Permitir que a Rádio Tatuapé FM registre suas interações neste site
        (tempo ouvindo, música tocando, cliques, rolagem e o país aproximado
        pelo navegador, para o contador de audiência mundial) para melhorar a
        programação? Seu IP e o seu local nunca são coletados, e você pode
        mudar de ideia quando quiser.
      </p>
      <div className="mt-6 flex flex-col gap-3">
        <button
          onClick={() => escolher(true)}
          className="btn-rock-primary w-full"
          data-testid="consent-permitir"
        >
          Permitir
        </button>
        <button
          onClick={() => escolher(false)}
          className="w-full rounded-xl border border-white/15 px-4 py-3 font-condensed text-base uppercase tracking-wider text-white/80 transition hover:border-white/40 hover:text-white"
          data-testid="consent-negar"
        >
          Não permitir
        </button>
      </div>
    </div>
  );
}

export default function LeadCaptureStep({ onDone }: { onDone: () => void }) {
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState('');
  const [enviado, setEnviado] = useState(false);

  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const whatsOk = whatsapp.replace(/\D/g, '').length >= 10;
  const podeEnviar = consent && (emailOk || whatsOk) && !busy;

  async function handleSubmit() {
    if (!podeEnviar) return;
    setBusy(true);
    setErro('');
    try {
      const res = await fetch(LEADS_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nome: nome.trim(),
          email: email.trim(),
          whatsapp: whatsapp.trim(),
          origem: 'site-radio-primeira-visita',
          consentimento: true,
          site: honeypot,
        }),
      });
      if (!res.ok) throw new Error('falha');
      marcarVisto();
      try {
        localStorage.setItem(LEAD_EMAIL_KEY, email.trim().toLowerCase());
      } catch {
        // vínculo do lead é opcional
      }
      setEnviado(true);
    } catch {
      setErro(
        'Não consegui enviar agora. Você pode tentar de novo ou entrar pelo WhatsApp aqui embaixo.',
      );
    } finally {
      setBusy(false);
    }
  }

  function handleSkip() {
    marcarVisto();
    onDone();
  }

  if (enviado) {
    return (
      <div data-testid="leads-done" className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border border-rock-red/50 bg-rock-red/15 shadow-glow">
          <Check className="h-8 w-8 text-rock-red" />
        </span>
        <h2 className="mt-4 font-display text-3xl tracking-wide text-white">
          Você entrou pra família!
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-white/60">
          Vamos te avisar das estreias e novidades da Rádio Tatuapé FM.
          Sem spam, prometido — e você pode sair quando quiser.
        </p>
        <button onClick={onDone} className="btn-rock-primary mt-6 w-full" data-testid="leads-continue">
          Continuar
        </button>
      </div>
    );
  }

  return (
    <div data-testid="leads-capture">
      <img
        src={import.meta.env.BASE_URL + 'logo_site_radio_tatuape_fm_.png'}
        alt="Logo da Rádio Tatuapé FM"
        className="mx-auto h-14 w-14 rounded-full border-2 border-rock-red/50 object-contain shadow-glow sm:h-20 sm:w-20"
      />
      <h2 className="mt-4 text-center font-display text-3xl tracking-wide text-white sm:text-4xl">
        Faça parte da Rádio Tatuapé FM
      </h2>
      <p className="mt-3 text-center font-condensed text-lg leading-snug text-white/75">
        Receba as atualizações, estreias e novidades no seu e-mail e
        WhatsApp.
      </p>

      <div className="mt-5 space-y-3">
        <input
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          placeholder="Seu nome (opcional)"
          autoComplete="name"
          className="w-full rounded-xl border border-white/15 bg-rock-black/50 px-4 py-3 text-white placeholder:text-white/40 focus:border-rock-red focus:outline-none"
          data-testid="leads-nome"
        />
        <input
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="Seu e-mail"
          type="email"
          autoComplete="email"
          className="w-full rounded-xl border border-white/15 bg-rock-black/50 px-4 py-3 text-white placeholder:text-white/40 focus:border-rock-red focus:outline-none"
          data-testid="leads-email"
        />
        <input
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          placeholder="Seu WhatsApp (com DDD)"
          type="tel"
          autoComplete="tel"
          className="w-full rounded-xl border border-white/15 bg-rock-black/50 px-4 py-3 text-white placeholder:text-white/40 focus:border-rock-red focus:outline-none"
          data-testid="leads-whatsapp"
        />
        {/* honeypot anti-robô: invisível para humanos */}
        <input
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          className="hidden"
        />
        <label className="flex cursor-pointer items-start gap-2.5 text-left text-sm leading-snug text-white/65">
          <input
            type="checkbox"
            checked={consent}
            onChange={(e) => setConsent(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-rock-red"
            data-testid="leads-consent"
          />
          Quero receber as atualizações da Rádio Tatuapé FM por e-mail
          e/ou WhatsApp. Sem spam — posso sair quando quiser.
        </label>
        {erro && (
          <p className="rounded-xl border border-rock-gold/40 bg-rock-gold/10 px-3 py-2 text-sm leading-snug text-rock-gold">
            {erro}
          </p>
        )}
      </div>

      <div className="mt-6 flex flex-col gap-3">
        <button
          onClick={handleSubmit}
          disabled={!podeEnviar}
          className="btn-rock-primary w-full disabled:opacity-50"
          data-testid="leads-submit"
        >
          <Mail className="h-5 w-5" />
          {busy ? 'Enviando…' : 'Quero receber'}
        </button>
        <a
          href="https://wa.me/5511970603441?text=Quero%20receber%20as%20atualiza%C3%A7%C3%B5es%20da%20R%C3%A1dio%20Tatuap%C3%A9%20FM"
          target="_blank"
          rel="noreferrer"
          onClick={marcarVisto}
          className="btn-rock-ghost flex w-full items-center justify-center gap-2"
          data-testid="leads-whats-direct"
        >
          <MessageCircle className="h-5 w-5" />
          Entrar pelo WhatsApp
        </a>
        <button onClick={handleSkip} className="btn-rock-ghost w-full" data-testid="leads-skip">
          <X className="h-4 w-4" />
          Agora não
        </button>
      </div>
      <p className="mt-4 text-center text-xs text-white/40">
        Seus dados ficam só com a Rádio Tatuapé FM. Nada de spam.
      </p>
    </div>
  );
}
