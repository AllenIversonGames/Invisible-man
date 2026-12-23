import {
  Pause,
  RotateCcw,
  Disc3,
  Eye,
  Palette,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import { THEME_LIST } from '../game/themes';
import type { DaydreamArea, HudSnapshot, ParkourAction, ThemeId } from '../game/types';

interface HUDProps {
  hud: HudSnapshot;
  showHints: boolean;
  onPause: () => void;
  onRestart: () => void;
  onToggleSlowMo: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onJump: () => void;
  onSlide: () => void;
  onLaneShift: (dir: -1 | 1) => void;
  onSwitchDaydreamArea: (area: DaydreamArea) => void;
}

const ACTION_LABELS: Partial<Record<ParkourAction, string>> = {
  wire_grind: 'Power Line Grind',
  vault: 'Speed Vault',
  slide: 'Slide',
  car_hop: 'Car-to-Car Leap',
  roof_stomp: 'Car Roof Landing',
  double_jump: 'Flip Jump',
  lane_shift: 'Lane Shift',
};

export function HUD({
  hud,
  showHints,
  onPause,
  onRestart,
  onToggleSlowMo,
  onSelectTheme,
  onJump,
  onSlide,
  onLaneShift,
  onSwitchDaydreamArea,
}: HUDProps) {
  if (hud.phase !== 'playing') return null;

  const actionLabel = ACTION_LABELS[hud.action];
  const isHighway = hud.stage === 'front_highway';
  const showProgressBar =
    hud.mode === 'story' &&
    (hud.stage === 'side_powerlines' || hud.stage === 'front_highway');

  const cycleTheme = () => {
    const idx = THEME_LIST.findIndex((t) => t.id === hud.theme);
    const next = THEME_LIST[(idx + 1) % THEME_LIST.length];
    onSelectTheme(next.id);
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-5">
      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-left: Stage, Distance, Echoes */}
        <div className="flex flex-col gap-1.5">
          <div className="inline-flex items-center gap-2.5 text-xs text-[#f4f1ea]/90 bg-[#0d1018]/80 px-3 py-1.5 rounded-md border border-[#f4f1ea]/12">
            <span className="font-medium text-[#f59e0b] whitespace-nowrap">{hud.stageLabel}</span>
            <span className="text-[#f4f1ea]/30">·</span>
            <span className="font-mono tabular-nums">{hud.distance}m</span>
            <span className="text-[#f4f1ea]/30">·</span>
            <span className="inline-flex items-center gap-1 font-mono tabular-nums">
              <Disc3 className="w-3.5 h-3.5 text-[#fbbf24]" />
              {hud.echoesRun}
            </span>
          </div>

          {showProgressBar && (
            <div className="flex items-center gap-2 px-1">
              <div className="w-40 h-1.5 rounded-full bg-[#f4f1ea]/18 overflow-hidden">
                <div
                  className="h-full bg-[#f59e0b] transition-all duration-150"
                  style={{ width: `${Math.round(hud.stageProgress * 100)}%` }}
                />
              </div>
              <span className="text-[11px] text-[#f4f1ea]/75 drop-shadow">
                {hud.stage === 'side_powerlines' ? 'To Car Roof' : 'To Power Lines'}
              </span>
            </div>
          )}

          {hud.mode === 'daydream' && (
            <div className="pointer-events-auto inline-flex items-center gap-1 bg-[#0d1018]/80 p-1 rounded-md border border-[#f4f1ea]/12 w-fit">
              {(
                [
                  { id: 'powerlines', label: 'Lines', active: hud.stage === 'side_powerlines' && hud.backdropMode === 'city' },
                  { id: 'highway', label: 'Cars', active: hud.stage === 'front_highway' },
                  { id: 'countryside', label: 'Country', active: hud.backdropMode === 'countryside' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSwitchDaydreamArea(item.id)}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors cursor-pointer ${
                    item.active
                      ? 'bg-[#f59e0b] text-[#11131a]'
                      : 'text-[#f4f1ea]/72 hover:text-[#f4f1ea]'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Top-right: Theme cycle, Reset, Pause */}
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={cycleTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/12 text-xs text-[#f4f1ea]/85 hover:bg-[#1a1f2d] transition-colors cursor-pointer"
            title="Switch Nostalgia Theme"
          >
            <Palette className="w-3.5 h-3.5 text-[#f59e0b]" />
            <span className="hidden sm:inline">
              {THEME_LIST.find((t) => t.id === hud.theme)?.name}
            </span>
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/12 text-xs text-[#f4f1ea]/85 hover:bg-[#1a1f2d] transition-colors cursor-pointer"
            title="Restart (R)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onPause}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/12 text-xs text-[#f4f1ea]/85 hover:bg-[#1a1f2d] transition-colors cursor-pointer"
            title="Pause (Esc)"
          >
            <Pause className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Pause</span>
          </button>
        </div>
      </div>

      {/* CENTER-TOP NOTIFICATION TOAST */}
      {hud.notification && (
        <div
          key={hud.notification.id}
          className="fixed top-20 left-1/2 -translate-x-1/2 bg-[#0d1018]/90 border border-[#f59e0b]/45 px-4 py-2 rounded-md text-center animate-screen-reveal"
        >
          <div className="text-sm font-semibold text-[#f4f1ea]">{hud.notification.title}</div>
          {hud.notification.detail && (
            <div className="text-xs text-[#f4f1ea]/72 mt-0.5">{hud.notification.detail}</div>
          )}
        </div>
      )}

      {/* BOTTOM BAR: Focus Slow-Mo Vision + Action Label + Quick Controls */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-left: Slow-Mo Vision toggle & Focus meter */}
        <div className="pointer-events-auto flex flex-col gap-1.5 bg-[#0d1018]/82 px-3 py-2 rounded-md border border-[#f4f1ea]/14 min-w-[164px]">
          <button
            type="button"
            onClick={onToggleSlowMo}
            className={`inline-flex items-center justify-between gap-2 text-xs font-medium transition-colors cursor-pointer ${
              hud.slowMoActive ? 'text-[#fde68a]' : 'text-[#f4f1ea]/85 hover:text-[#f4f1ea]'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              <Eye className={`w-3.5 h-3.5 ${hud.slowMoActive ? 'text-[#fbbf24]' : 'text-[#f59e0b]'}`} />
              Slow-Mo Vision
            </span>
            <span className="font-mono text-[10px] text-[#f4f1ea]/55">Shift / F</span>
          </button>
          <div className="h-1.5 w-full rounded-full bg-[#f4f1ea]/16 overflow-hidden">
            <div
              className="h-full transition-all duration-100"
              style={{
                width: `${Math.round(hud.focusEnergy * 100)}%`,
                backgroundColor: hud.slowMoActive ? '#fde047' : '#f59e0b',
              }}
            />
          </div>
        </div>

        {/* Bottom-center: Action & hint */}
        <div className="hidden sm:flex flex-1 flex-col items-center">
          {actionLabel && (
            <div
              className="text-base font-bold tracking-wider uppercase text-[#fde68a] drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)] mb-0.5"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {actionLabel}
              {hud.comboCount >= 2 ? ` · ${hud.comboCount}× Flow` : ''}
            </div>
          )}
          {showHints && hud.contextHint && (
            <div className="text-xs text-[#f4f1ea]/85 bg-[#0d1018]/78 px-3 py-1 rounded-md border border-[#f4f1ea]/12">
              {hud.contextHint}
            </div>
          )}
        </div>

        {/* Bottom-right: Touch/Click Controls + Car Speed */}
        <div className="flex items-center gap-2 pointer-events-auto">
          {isHighway && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onLaneShift(-1)}
                className="p-2 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/14 text-[#f4f1ea]/85 active:bg-[#f59e0b] active:text-[#111] cursor-pointer"
                aria-label="Lane left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onLaneShift(1)}
                className="p-2 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/14 text-[#f4f1ea]/85 active:bg-[#f59e0b] active:text-[#111] cursor-pointer"
                aria-label="Lane right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onSlide}
            className="sm:hidden p-2 rounded-md bg-[#0d1018]/80 border border-[#f4f1ea]/14 text-[#f4f1ea]/85 cursor-pointer"
            aria-label="Slide"
          >
            <ArrowDown className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onJump}
            className="sm:hidden p-2 rounded-md bg-[#f59e0b] text-[#11131a] cursor-pointer"
            aria-label="Jump"
          >
            <ArrowUp className="w-4 h-4" />
          </button>
          <div className="hidden sm:block bg-[#0d1018]/80 px-3 py-1.5 rounded-md border border-[#f4f1ea]/12 text-right">
            <div className="font-mono tabular-nums text-base font-semibold text-[#f4f1ea]">
              {hud.speedMph}
              <span className="text-[10px] text-[#f4f1ea]/50 ml-1">mph</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
