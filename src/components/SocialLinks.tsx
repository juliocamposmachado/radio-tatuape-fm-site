import { AtSign, Instagram, Facebook, Youtube, MessageCircle, Users } from 'lucide-react';
import { SOCIAL_LINKS } from '@/data/site';

const ICONS: Record<string, typeof Instagram> = {
  instagram: Instagram,
  threads: AtSign,
  facebook: Facebook,
  youtube: Youtube,
  whatsapp: MessageCircle,
  grupo: Users,
};

export default function SocialLinks() {
  return (
    <section id="redes" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-rock-steel to-rock-graphite p-8 text-center sm:p-12">
          <p className="section-eyebrow">Conecte-se</p>
          <h2 className="section-title mt-2">SIGA A TATUAPÉ FM</h2>
          <p className="mx-auto mt-4 max-w-xl text-white/60">
            Acompanhe a rádio nas redes sociais. Novidades, clássicos e muito Rock.
          </p>

          <div className="mt-10 flex flex-wrap justify-center gap-4">
            {SOCIAL_LINKS.map((social) => {
              const Icon = ICONS[social.key] ?? Instagram;
              const enabled = Boolean(social.href);
              const content = (
                <div
                  className={`flex items-center gap-3 rounded-2xl border px-5 py-4 transition ${
                    enabled
                      ? 'border-white/10 bg-rock-graphite hover:border-rock-red/50 hover:bg-rock-steel'
                      : 'border-dashed border-white/10 bg-rock-graphite/50 opacity-60'
                  }`}
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-full bg-rock-red/10 text-rock-red">
                    <Icon className="h-5 w-5" />
                  </span>
                  <div className="text-left">
                    <p className="font-condensed text-sm font-semibold uppercase tracking-wider text-white">
                      {social.label}
                    </p>
                    <p className="text-xs text-white/50">
                      {enabled ? social.handle : 'Em breve'}
                    </p>
                  </div>
                </div>
              );

              return enabled ? (
                <a
                  key={social.key}
                  href={social.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {content}
                </a>
              ) : (
                <div key={social.key}>{content}</div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
