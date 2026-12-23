import { THEMES } from '../game/themes';
import type { ThemeId } from '../game/types';

interface ThemeOverlayProps {
  theme: ThemeId;
  slowMoActive: boolean;
  timeScale: number;
  roofImpact: number;
}

const RAIN_DROPS = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  left: `${(i * 19 + 7) % 100}%`,
  delay: `${((i * 0.13) % 0.72).toFixed(2)}s`,
  duration: `${(0.55 + (i % 4) * 0.1).toFixed(2)}s`,
  height: `${28 + (i % 3) * 18}px`,
}));

export function ThemeOverlay({ theme, slowMoActive, timeScale, roofImpact }: ThemeOverlayProps) {
  const cfg = THEMES[theme];
  const slowStrength = Math.max(0, Math.min(1, (1 - timeScale) / 0.68));

  return (
    <div className="fixed inset-0 z-[5] pointer-events-none overflow-hidden">
      {/* Base theme atmospheric grading & vignette */}
      <div className={`absolute inset-0 transition-opacity duration-500 ${cfg.overlayClass}`} />

      {/* Falling rain streaks for Rainy Night */}
      {cfg.hasRain && (
        <div className="absolute inset-0 overflow-hidden">
          {RAIN_DROPS.map((d) => (
            <div
              key={d.id}
              className="rain-streak absolute top-[-12vh] w-[1.5px] bg-gradient-to-b from-transparent via-[#bae6fd]/65 to-transparent"
              style={{
                left: d.left,
                height: d.height,
                animationDelay: d.delay,
                animationDuration: d.duration,
              }}
            />
          ))}
        </div>
      )}

      {theme === 'vhs_2004' && (
        <div className="fixed bottom-4 left-4 text-[11px] font-mono tabular-nums text-[#f4f1ea]/65 tracking-wider">
          SP · OCT 24 2004 · 18:48
        </div>
      )}

      {theme === 'memory_trip' && (
        <div className="memory-haze-layer absolute inset-0 pointer-events-none" />
      )}

      {/* Dreamy Slow-Mo Vision focus edge vignette */}
      {slowStrength > 0.02 && (
        <div
          className="absolute inset-0 transition-opacity duration-150"
          style={{
            opacity: slowStrength * 0.92,
            background:
              'radial-gradient(circle at 50% 50%, transparent 40%, rgba(245, 158, 11, 0.24) 80%, rgba(12, 10, 20, 0.68) 100%)',
          }}
        />
      )}

      {/* Brief subtle flash along top window edge when runner stomps onto your roof */}
      {roofImpact > 0.05 && (
        <div
          className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#fde68a]/35 to-transparent"
          style={{ opacity: roofImpact }}
        />
      )}

      {/* Tiny slow-mo label only when actively slowing down vision */}
      {slowMoActive && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 text-[11px] font-mono tracking-wider text-[#fde68a]/90 bg-[#0d0f18]/75 px-3 py-1 rounded border border-[#f59e0b]/40">
          Slow-Mo Vision · {timeScale.toFixed(2)}×
        </div>
      )}
    </div>
  );
}
