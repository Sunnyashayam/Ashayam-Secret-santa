import type { CSSProperties } from 'react';

interface SnowfallProps {
  density?: 'light' | 'festive';
  tone?: 'light' | 'gold';
}

const FLAKES = Array.from({ length: 24 }, (_, idx) => {
  const left = ((idx * 37 + 11) % 96) + 2;
  const size = (idx % 3) * 2 + 3;
  const duration = 11 + (idx % 7) * 2.1;
  const delay = -(idx * 1.35);
  const sway = (idx % 2 === 0 ? 1 : -1) * (12 + (idx % 4) * 7);
  const opacity = 0.22 + (idx % 4) * 0.1;
  return { id: idx, left, size, duration, delay, sway, opacity };
});

export function Snowfall({ density = 'light', tone = 'light' }: SnowfallProps) {
  const items = density === 'festive' ? FLAKES : FLAKES.slice(0, 14);
  const colorClass = tone === 'gold' ? 'bg-[#E8D5A8]' : 'bg-white';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden select-none"
    >
      {items.map((flake) => {
        const style = {
          left: `${flake.left}%`,
          width: `${flake.size}px`,
          height: `${flake.size}px`,
          '--snow-duration': `${flake.duration}s`,
          '--snow-delay': `${flake.delay}s`,
          '--snow-sway': `${flake.sway}px`,
          '--snow-opacity': flake.opacity,
        } as CSSProperties;

        return (
          <span
            key={flake.id}
            style={style}
            className={`snowflake-particle absolute -top-4 rounded-full ${colorClass}`}
          />
        );
      })}
    </div>
  );
}
