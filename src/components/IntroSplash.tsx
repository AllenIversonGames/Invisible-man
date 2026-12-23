import { BatteryLow, SkipForward } from 'lucide-react';
import type { GamePhase } from '../game/types';

interface IntroSplashProps {
  phase: GamePhase;
  progress: number;
  onAdvance: () => void;
  onSkip: () => void;
}

export function IntroSplash({ phase, progress, onAdvance, onSkip }: IntroSplashProps) {
  if (phase !== 'intro_phone' && phase !== 'intro_window' && phase !== 'intro_powerline') {
    return null;
  }

  const batteryPct = progress < 0.35 ? 2 : progress < 0.72 ? 1 : 0;
  const phoneShuttingDown = progress >= 0.72;
  const phoneDropOffset = phase === 'intro_phone' ? Math.max(0, (progress - 0.85) / 0.15) * 42 : 100;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto"
      onClick={onAdvance}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onAdvance();
      }}
      aria-label="Continue opening sequence"
    >
      {/* Subtle cinema letterbox bars */}
      <div
        className="w-full bg-[#07080d] transition-transform duration-700"
        style={{ height: phase === 'intro_phone' ? '6%' : '10%' }}
      />

      {/* Dim vignette during phone dying phase */}
      {phase === 'intro_phone' && (
        <div
          className="fixed inset-0 bg-[#07080d] transition-opacity duration-700 pointer-events-none"
          style={{ opacity: phoneShuttingDown ? 0.58 : 0.78 }}
        />
      )}

      {/* Center focal content */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6">
        {phase === 'intro_phone' && (
          <div
            className="relative flex flex-col items-center transition-transform duration-500"
            style={{
              transform: `translateY(${phoneDropOffset}vh)`,
              opacity: Math.max(0.05, 1 - phoneDropOffset / 60),
            }}
          >
            {/* Nostalgic Handheld Phone Frame */}
            <div className="relative w-[256px] sm:w-[276px] h-[476px] rounded-[36px] bg-[#161820] border-[3px] border-[#2c3140] shadow-[0_32px_90px_rgba(0,0,0,0.85)] p-3 flex flex-col">
              {/* Top earpiece notch */}
              <div className="mx-auto mt-1 mb-2 h-1.5 w-16 rounded-full bg-[#0b0d13]" />

              {/* Screen */}
              <div
                className="relative flex-1 rounded-[24px] bg-[#0a0b10] overflow-hidden flex flex-col items-center justify-center px-5 text-center transition-opacity duration-500"
                style={{ opacity: phoneShuttingDown ? 0.28 : 0.96 }}
              >
                {/* Status bar */}
                <div className="absolute top-3 left-5 right-5 flex items-center justify-between text-[11px] font-mono tabular-nums text-[#f4f1ea]/55">
                  <span>6:48</span>
                  <span className="text-[#ef4444]">{batteryPct}%</span>
                </div>

                {!phoneShuttingDown ? (
                  <>
                    <BatteryLow className="w-16 h-16 text-[#ef4444] mb-4" strokeWidth={1.5} />
                    <div className="text-3xl font-mono tabular-nums font-semibold tracking-tight text-[#f4f1ea]">
                      {batteryPct}%
                    </div>
                    <p className="mt-2 text-sm text-[#f4f1ea]/65">
                      Low battery · Shutting down
                    </p>
                    <div className="mt-5 w-28 h-1.5 rounded-full bg-[#f4f1ea]/12 overflow-hidden">
                      <div
                        className="h-full bg-[#ef4444] transition-all duration-300"
                        style={{ width: `${batteryPct * 12}%` }}
                      />
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-3">
                    <div className="w-7 h-7 rounded-full border-2 border-[#f4f1ea]/20 border-t-[#f4f1ea]/80 animate-spin" />
                    <span className="text-xs font-mono text-[#f4f1ea]/50">
                      Powering off...
                    </span>
                  </div>
                )}
              </div>

              {/* Bottom home indicator */}
              <div className="mx-auto mt-2.5 h-1 w-20 rounded-full bg-[#f4f1ea]/18" />
            </div>

            <p className="mt-5 text-xs tracking-wide text-[#f4f1ea]/60">
              Backseat · Dusk · Click or press Space to look up
            </p>
          </div>
        )}

        {phase === 'intro_window' && (
          <div className="mt-auto mb-4 text-center animate-screen-reveal pointer-events-none">
            <p className="text-sm sm:text-base text-[#f4f1ea]/82 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
              Nothing to do. Just the streetlights and power lines passing by.
            </p>
          </div>
        )}

        {phase === 'intro_powerline' && (
          <div className="relative w-full flex-1 flex flex-col justify-end pb-4 pointer-events-none">
            {/* Subtle kinetic motion lines during power-line sprint */}
            {progress > 0.08 && progress < 0.78 && (
              <div className="fixed inset-0 pointer-events-none overflow-hidden opacity-35">
                {[18, 34, 62, 76].map((top, i) => (
                  <div
                    key={top}
                    className="speed-line absolute right-[-30vw] h-[1px] w-[28vw] bg-gradient-to-l from-transparent via-[#fde68a] to-transparent"
                    style={{
                      top: `${top}%`,
                      animationDelay: `${i * 0.11}s`,
                      animationDuration: `${0.38 + i * 0.06}s`,
                    }}
                  />
                ))}
              </div>
            )}

            <div className="text-center animate-screen-reveal">
              <p className="text-sm text-[#f59e0b]/95 font-medium drop-shadow">
                There he is again
              </p>
              <h1
                className="mt-1 font-bold tracking-tight text-[#f4f1ea] drop-shadow-[0_4px_20px_rgba(0,0,0,0.85)]"
                style={{
                  fontFamily: 'var(--font-display)',
                  fontSize: 'clamp(2.25rem, 5vw, 4rem)',
                }}
              >
                The Invisible Parkour Man
              </h1>
            </div>
          </div>
        )}
      </div>

      {/* Bottom cinema bar + discrete skip button */}
      <div
        className="relative z-10 w-full bg-[#07080d] flex items-center justify-end px-6 transition-transform duration-700"
        style={{ height: phase === 'intro_phone' ? '6%' : '10%' }}
      >
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSkip();
          }}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#f4f1ea]/75 hover:text-[#f4f1ea] transition-colors cursor-pointer"
        >
          <span>Skip intro</span>
          <SkipForward className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
