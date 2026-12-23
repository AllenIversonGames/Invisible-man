import { BatteryCharging, BatteryLow, Cable } from 'lucide-react';
import type { TunnelPhase } from '../game/types';

interface TunnelChargerOverlayProps {
  tunnelPhase: TunnelPhase | null;
  progress: number;
  onAdvance: () => void;
}

export function TunnelChargerOverlay({ tunnelPhase, progress, onAdvance }: TunnelChargerOverlayProps) {
  if (!tunnelPhase) return null;

  const isPhone = tunnelPhase === 'phone';
  const isPlugged = tunnelPhase === 'plugged';
  const chargePct = isPlugged ? Math.min(4, 1 + Math.floor(progress * 4)) : 0;

  return (
    <div
      className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-auto"
      onClick={onAdvance}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') onAdvance();
      }}
      aria-label="Continue tunnel sequence"
    >
      <div className="w-full h-[9%] bg-[#05060a]" />

      <div className="relative flex-1 flex flex-col items-center justify-center px-6">
        {tunnelPhase === 'entering' && (
          <p className="mt-auto mb-5 text-sm text-[#f4f1ea]/80 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            Pulling into the tunnel
          </p>
        )}

        {(isPhone || isPlugged) && (
          <div className="flex flex-col items-center animate-screen-reveal">
            <div className="relative w-[228px] sm:w-[248px] h-[396px] rounded-[32px] bg-[#141720] border-[3px] border-[#2c3140] shadow-[0_28px_80px_rgba(0,0,0,0.88)] p-3 flex flex-col">
              <div className="mx-auto mt-1 mb-2 h-1.5 w-14 rounded-full bg-[#090b10]" />
              <div className="relative flex-1 rounded-[22px] bg-[#0a0c12] flex flex-col items-center justify-center px-5 text-center">
                {isPhone ? (
                  <>
                    <BatteryLow className="w-12 h-12 text-[#ef4444] mb-3" strokeWidth={1.6} />
                    <div className="text-2xl font-mono tabular-nums font-semibold text-[#f4f1ea]">0%</div>
                    <p className="mt-2 text-xs text-[#f4f1ea]/65">Still dead. Middle console has a cord.</p>
                  </>
                ) : (
                  <>
                    <BatteryCharging className="w-12 h-12 text-[#34d399] mb-3" strokeWidth={1.6} />
                    <div className="text-2xl font-mono tabular-nums font-semibold text-[#f4f1ea]">{chargePct}%</div>
                    <p className="mt-2 text-xs text-[#34d399]/85">Charging from console</p>
                    <div className="mt-4 w-24 h-1.5 rounded-full bg-[#f4f1ea]/12 overflow-hidden">
                      <div
                        className="h-full bg-[#34d399] transition-all duration-300"
                        style={{ width: `${Math.max(12, chargePct * 18)}%` }}
                      />
                    </div>
                  </>
                )}
              </div>
              <div className="mx-auto mt-2 h-1 w-16 rounded-full bg-[#f4f1ea]/18" />
            </div>

            <div className="relative -mt-1 flex flex-col items-center">
              <div
                className="w-3 h-3 rounded-b bg-[#2e3442] transition-opacity duration-300"
                style={{ opacity: isPlugged ? 1 : 0.3 }}
              />
              <div
                className="w-1 bg-[#252a36] transition-all duration-500"
                style={{ height: isPlugged ? 46 : 18 }}
              />
              <div className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-[#111520]/90 border border-[#f4f1ea]/14 px-3 py-1 text-[11px] font-medium text-[#f4f1ea]/80">
                <Cable className={`w-3.5 h-3.5 ${isPlugged ? 'text-[#34d399]' : 'text-[#f59e0b]'}`} />
                <span>{isPlugged ? 'Console cord connected' : 'Tap or press Space to plug in'}</span>
              </div>
            </div>
          </div>
        )}

        {tunnelPhase === 'lookup' && (
          <p className="mt-auto mb-5 text-sm text-[#f4f1ea]/85 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]">
            Past the city limits
          </p>
        )}
      </div>

      <div className="w-full h-[9%] bg-[#05060a]" />
    </div>
  );
}
