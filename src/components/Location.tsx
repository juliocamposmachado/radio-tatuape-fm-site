import { MapPin, Navigation } from 'lucide-react';
import { RADIO } from '@/data/site';

export default function Location() {
  const { line1, district, city, zip, country } = RADIO.address;
  const fullAddress = [line1, district, city, zip, country]
    .filter(Boolean)
    .join(', ');
  const mapsLink = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    fullAddress
  )}`;
  const embedLink = `https://www.google.com/maps?q=${encodeURIComponent(
    fullAddress
  )}&output=embed`;

  return (
    <section id="onde-estamos" className="py-20 sm:py-28">
      <div className="container-rock">
        <div className="text-center">
          <p className="section-eyebrow">Localização</p>
          <h2 className="section-title mt-2">ONDE ESTAMOS</h2>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-2">
          {/* Address */}
          <div className="flex flex-col justify-center">
            <div className="flex items-start gap-3">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-rock-red/40 bg-rock-red/10 text-rock-red">
                <MapPin className="h-6 w-6" />
              </span>
              <div>
                <p className="font-display text-2xl tracking-wide text-white">
                  Rádio Tatuapé FM
                </p>
                <address className="mt-2 not-italic leading-relaxed text-white/70">
                  {line1}
                  <br />
                  {district}
                  <br />
                  {city}
                  {zip && (
                    <>
                      <br />
                      CEP {zip}
                    </>
                  )}
                  <br />
                  {country}
                </address>
              </div>
            </div>

            <a
              href={mapsLink}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-rock-primary mt-8 w-fit"
            >
              <Navigation className="h-5 w-5" />
              Como Chegar
            </a>
          </div>

          {/* Map */}
          <div className="overflow-hidden rounded-2xl border border-white/10">
            <iframe
              title="Mapa Rádio Tatuapé FM"
              src={embedLink}
              className="h-72 w-full sm:h-80 lg:h-full"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
