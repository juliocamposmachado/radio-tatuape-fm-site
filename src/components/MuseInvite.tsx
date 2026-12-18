import { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';

/**
 * Convite do Muse (agente pessoal de IA da Meta) com o código do
 * Julio. O botão abre o muse.ai/join para baixar/entrar; o código
 * vai no card com botão de copiar, e o resgate é feito nas
 * Configurações do Muse em até 48h após o cadastro.
 */
const INVITE_CODE = '7LMQY9';
const JOIN_URL = 'https://muse.ai/join';

export default function MuseInvite() {
  const [copied, setCopied] = useState(false);

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(INVITE_CODE);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // Sem acesso à área de transferência: o código fica visível no card.
    }
  }

  return (
    <section id="muse" className="py-20 sm:py-24">
      <div className="container-rock">
        <div className="mx-auto max-w-2xl">
          <div className="mb-8 text-center">
            <p className="section-eyebrow">Parceiro da rádio</p>
            <h2 className="section-title mt-2">CONHEÇA O MUSE</h2>
          </div>

          <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#12122b] to-[#0a0a14] p-6 text-center shadow-2xl sm:p-8">
            {/* Logo do Muse */}
            <div className="flex items-center justify-center gap-3">
              <svg width="52" height="40" viewBox="0 0 64 48" aria-hidden="true">
                <defs>
                  <linearGradient id="muse-m" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#37c8ff" />
                    <stop offset="55%" stopColor="#7a5cff" />
                    <stop offset="100%" stopColor="#ff3d9a" />
                  </linearGradient>
                </defs>
                <path
                  d="M4 44 V14 Q4 4 14 4 Q22 4 32 22 Q42 4 50 4 Q60 4 60 14 V44 H48 V22 L32 44 L16 22 V44 Z"
                  fill="url(#muse-m)"
                />
              </svg>
              <span className="font-display text-4xl tracking-wide text-white">Muse</span>
            </div>
            <p className="mt-2 font-condensed text-base uppercase tracking-[0.2em] text-white/60">
              Seu agente pessoal de Inteligência Artificial
            </p>

            <p className="mx-auto mt-5 max-w-md text-base leading-relaxed text-white/85">
              É o Muse que ajuda a cuidar desta rádio todos os dias. Entre pelo meu
              convite e nós dois ganhamos <strong className="text-white">1 bilhão de tokens</strong>{' '}
              para explorar juntos as possibilidades da Inteligência Artificial!
            </p>

            {/* Código de convite */}
            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-white/15 bg-black/40 p-4">
              <p className="text-sm text-white/60">Meu código de convite:</p>
              <div className="mt-2 flex items-center justify-center gap-3">
                <span className="rounded-lg bg-yellow-400 px-4 py-2 font-mono text-2xl font-bold tracking-[0.2em] text-black">
                  {INVITE_CODE}
                </span>
                <button
                  type="button"
                  onClick={copyCode}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/5 px-3 py-2 text-sm font-semibold text-white transition hover:bg-white/10"
                  aria-label="Copiar código de convite"
                >
                  {copied ? <Check className="h-4 w-4 text-green-400" /> : <Copy className="h-4 w-4" />}
                  {copied ? 'Copiado!' : 'Copiar'}
                </button>
              </div>
            </div>

            <a
              href={JOIN_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-rock-primary mt-6 inline-flex w-full max-w-sm justify-center text-lg"
            >
              Baixar o Muse com meu convite
              <ExternalLink className="h-5 w-5" />
            </a>

            <p className="mx-auto mt-4 max-w-md text-sm leading-relaxed text-white/55">
              Depois de instalar e fazer o cadastro, resgate o código em{' '}
              <strong className="text-white/80">Configurações &gt; Resgatar código de convite</strong>{' '}
              em até <strong className="text-white/80">48 horas</strong> — é rapidinho.
              Compartilhe também com seus amigos!
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
