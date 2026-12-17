interface EqualizerProps {
  active: boolean;
  bars?: number;
  className?: string;
}

export default function Equalizer({ active, bars = 5, className = '' }: EqualizerProps) {
  return (
    <div className={`flex items-end justify-center gap-1 ${className}`} aria-hidden="true">
      {Array.from({ length: bars }).map((_, i) => (
        <span
          key={i}
          className={`eq-bar w-1.5 rounded-full bg-rock-red ${
            active ? 'animate-eq' : 'opacity-30'
          }`}
          style={{
            height: '100%',
            transform: active ? undefined : 'scaleY(0.2)',
            animationDelay: `${i * 0.12}s`,
            animationDuration: `${0.7 + (i % 3) * 0.15}s`,
          }}
        />
      ))}
    </div>
  );
}
