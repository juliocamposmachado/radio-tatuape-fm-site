import { ABOUT_PARAGRAPHS } from '@/data/site';
import { Flame, Disc3, Music4 } from 'lucide-react';

export default function About() {
  return (
    <section id="sobre" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="grid items-center gap-12 lg:grid-cols-2">
          {/* Text */}
          <div>
            <p className="section-eyebrow">A nossa proposta</p>
            <h2 className="section-title mt-2">MAIS ROCK. MENOS MÚSICA DESCARTÁVEL.</h2>
            <div className="mt-6 space-y-4">
              {ABOUT_PARAGRAPHS.map((p, i) => (
                <p key={i} className="text-lg text-white/70">
                  {p}
                </p>
              ))}
            </div>
          </div>

          {/* Visual */}
          <div className="relative flex items-center justify-center">
            <div className="relative h-72 w-72 sm:h-80 sm:w-80">
              {/* Vinyl record */}
              <div className="absolute inset-0 rounded-full border-4 border-rock-metal bg-gradient-to-br from-rock-steel to-rock-black shadow-metal animate-spinSlow">
                <div className="absolute inset-6 rounded-full border border-white/5" />
                <div className="absolute inset-12 rounded-full border border-white/5" />
                <div className="absolute inset-20 rounded-full border border-white/5" />
                <div className="absolute left-1/2 top-1/2 h-20 w-20 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rock-red shadow-glow">
                  <div className="absolute left-1/2 top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-rock-black" />
                </div>
              </div>
              {/* Floating icons */}
              <span className="absolute -left-6 top-4 flex h-12 w-12 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red">
                <Flame className="h-6 w-6" />
              </span>
              <span className="absolute -right-4 top-1/2 flex h-12 w-12 items-center justify-center rounded-full border border-rock-gold/40 bg-rock-gold/10 text-rock-gold">
                <Disc3 className="h-6 w-6" />
              </span>
              <span className="absolute bottom-2 left-1/3 flex h-12 w-12 items-center justify-center rounded-full border border-white/20 bg-white/5 text-white">
                <Music4 className="h-6 w-6" />
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
