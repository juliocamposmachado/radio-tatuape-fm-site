import { Radio, MapPin } from 'lucide-react';
import { RADIO, NAV_LINKS } from '@/data/site';
import AgradecimentoMeta from './AgradecimentoMeta';
import SeloSentinela from './SeloSentinela';

export default function Footer() {
  function handleNav(href: string) {
    document.querySelector(href)?.scrollIntoView({ behavior: 'smooth' });
  }

  return (
    <footer id="contato" className="border-t border-white/10 bg-rock-black pb-32 pt-16 sm:pb-36">
      <div className="container-rock">
        <div className="grid gap-10 md:grid-cols-3">
          {/* Brand */}
          <div>
            <div className="flex items-center gap-2.5">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-rock-red/50 bg-rock-red/10">
                <Radio className="h-5 w-5 text-rock-red" />
              </span>
              <span className="font-display text-xl tracking-wide text-white">
                {RADIO.name}
              </span>
            </div>
            <p className="mt-4 font-condensed text-lg text-rock-gold">
              {RADIO.slogan}
            </p>
            <p className="mt-3 text-sm text-white/60">{RADIO.genres}</p>
          </div>

          {/* Nav */}
          <div>
            <h3 className="font-condensed text-sm uppercase tracking-[0.25em] text-white/40">
              Navegação
            </h3>
            <ul className="mt-4 space-y-2">
              {NAV_LINKS.map((link) => (
                <li key={link.href}>
                  <button
                    onClick={() => handleNav(link.href)}
                    className="font-condensed text-base text-white/70 transition hover:text-rock-red"
                  >
                    {link.label}
                  </button>
                </li>
              ))}
              <li>
                <a
                  href="https://muse.ai/s/musinho-2d-ha6xvkcgj5xaxp/LpWT5lfmgb5PEu36SGwTqSDaEuHBdVGtsYaKFMup33c"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-condensed text-base text-white/70 transition hover:text-rock-red"
                >
                  Conheça o Musinho 🧬
                </a>
              </li>
            </ul>
          </div>

          {/* Location */}
          <div>
            <h3 className="font-condensed text-sm uppercase tracking-[0.25em] text-white/40">
              Localização
            </h3>
            <div className="mt-4 flex items-start gap-2 text-white/70">
              <MapPin className="mt-1 h-5 w-5 shrink-0 text-rock-red" />
              <address className="not-italic leading-relaxed">
                {RADIO.address.line1} — {RADIO.address.district}
                <br />
                {RADIO.address.city}
                <br />
                CEP {RADIO.address.zip} — {RADIO.address.country}
              </address>
            </div>
          </div>
        </div>

        {/* Agradecimento à Meta + código do Julio (temporário — ver AgradecimentoMeta.tsx) */}
        <AgradecimentoMeta />

        {/* Selo Sentinela Anti-Golpe (ver SeloSentinela.tsx) */}
        <SeloSentinela />

        <div className="mt-12 border-t border-white/10 pt-6 text-center">
          <p className="text-sm text-white/50">
            © 2026 {RADIO.name} — Todos os direitos reservados.
          </p>
          <p className="mt-3 text-sm text-white/50">
            Site criado por Julio Cesar Campos Machado
          </p>
          <p className="mt-1 text-sm text-white/50">
            <a
              href="https://likelook.wixsite.com/solutions"
              target="_blank"
              rel="noopener noreferrer"
              className="text-rock-gold transition hover:text-white"
            >
              Like Look Solutions — Soluções e Consultoria de TI, desde 1994
            </a>
          </p>
          <p className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-sm text-white/50">
            <a href="mailto:juliocamposmachado@gmail.com" className="transition hover:text-white">
              juliocamposmachado@gmail.com
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://www.linkedin.com/in/juliocamposmachado"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-white"
            >
              LinkedIn
            </a>
            <span aria-hidden="true">·</span>
            <a
              href="https://wa.me/5511970603441"
              target="_blank"
              rel="noopener noreferrer"
              className="transition hover:text-white"
            >
              WhatsApp +55 11 97060-3441
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
