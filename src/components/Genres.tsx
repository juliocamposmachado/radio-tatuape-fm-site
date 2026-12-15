import { GENRES } from '@/data/site';

export default function Genres() {
  return (
    <section id="estilos" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">O que toca</p>
          <h2 className="section-title mt-2">NA TATUAPÉ FM</h2>
          <p className="mx-auto mt-4 max-w-2xl text-white/60">
            Uma jornada musical abrangente e eclética — dos clássicos atemporais às
            raridades que você só encontra aqui.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {GENRES.map((genre) => (
            <div key={genre.title} className="card-rock p-6">
              <span className="text-4xl">{genre.icon}</span>
              <h3 className="mt-4 font-display text-2xl tracking-wide text-white">
                {genre.title}
              </h3>
              <p className="mt-2 text-sm text-white/60">{genre.desc}</p>
            </div>
          ))}
        </div>

        {/* Extra: current bands */}
        <div className="mt-6 rounded-2xl border border-rock-gold/30 bg-rock-gold/5 p-6 text-center sm:p-8">
          <h3 className="font-display text-2xl tracking-wide text-rock-gold sm:text-3xl">
            Bandas atuais com influência sonora dos anos 80
          </h3>
          <p className="mt-2 text-white/60">
            Novas bandas que mantêm viva a essência do Rock clássico e o espírito dos anos 80.
          </p>
        </div>
      </div>
    </section>
  );
}
