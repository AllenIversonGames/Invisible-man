import { useState } from 'react';
import {
  Play,
  CarFront,
  Infinity as InfinityIcon,
  CloudSun,
  Settings,
  Film,
  Palette,
  RotateCcw,
  Trees,
  X,
} from 'lucide-react';
import { THEME_LIST } from '../game/themes';
import type {
  GameMode,
  GamePhase,
  GameSettings,
  PlayerProgress,
  RunSummary,
  ThemeId,
} from '../game/types';

type MenuPanel = 'home' | 'themes' | 'settings';

interface MenusProps {
  phase: GamePhase;
  progress: PlayerProgress;
  runSummary: RunSummary | null;
  onStartRun: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onExitToMenu: () => void;
  onReplayIntro: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  onUpdateSettings: (partial: Partial<GameSettings>) => void;
  onResetProgress: () => void;
  onStartCountryside: () => void;
}

export function Menus({
  phase,
  progress,
  runSummary,
  onStartRun,
  onResume,
  onRestart,
  onExitToMenu,
  onReplayIntro,
  onSelectTheme,
  onUpdateSettings,
  onResetProgress,
  onStartCountryside,
}: MenusProps) {
  const [panel, setPanel] = useState<MenuPanel>('home');
  const [confirmReset, setConfirmReset] = useState(false);

  if (phase !== 'menu' && phase !== 'paused' && phase !== 'run_over') {
    return null;
  }

  const renderThemeGrid = () => (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
      {THEME_LIST.map((t) => {
        const active = progress.settings.theme === t.id;
        return (
          <button
            key={t.id}
            type="button"
            onClick={() => onSelectTheme(t.id)}
            className={`flex items-center justify-between gap-3 px-3.5 py-3 rounded-md border text-left transition-colors cursor-pointer ${
              active
                ? 'bg-[#1f2435] border-[#f59e0b]/60 text-[#f4f1ea]'
                : 'bg-[#0e1018]/90 border-[#f4f1ea]/12 text-[#f4f1ea]/80 hover:bg-[#171b28]'
            }`}
          >
            <div>
              <div className="text-sm font-semibold">{t.name}</div>
              <div className="text-[11px] text-[#f4f1ea]/55 mt-0.5">{t.subtitle}</div>
            </div>
            <span
              className="w-4 h-4 rounded-full shrink-0 border border-white/25"
              style={{ backgroundColor: t.swatch }}
            />
          </button>
        );
      })}
    </div>
  );

  const renderSettingsContent = () => (
    <div className="space-y-4 text-sm">
      <div>
        <div className="flex justify-between text-xs text-[#f4f1ea]/75 mb-1.5">
          <span>Music Volume</span>
          <span className="font-mono tabular-nums">{Math.round(progress.settings.musicVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={progress.settings.musicVolume}
          onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
          className="game-slider w-full"
        />
      </div>

      <div>
        <div className="flex justify-between text-xs text-[#f4f1ea]/75 mb-1.5">
          <span>Sound Effects</span>
          <span className="font-mono tabular-nums">{Math.round(progress.settings.sfxVolume * 100)}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={progress.settings.sfxVolume}
          onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
          className="game-slider w-full"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
        {(
          [
            { key: 'shadows', label: 'Shadows' },
            { key: 'showHints', label: 'Hints' },
            { key: 'reducedMotion', label: 'Reduced Motion' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => onUpdateSettings({ [item.key]: !progress.settings[item.key] })}
            className={`flex items-center justify-between px-3 py-2 rounded-md text-xs border transition-colors cursor-pointer ${
              progress.settings[item.key]
                ? 'bg-[#f59e0b]/18 border-[#f59e0b]/45 text-[#fde68a]'
                : 'bg-[#0e1018] border-[#f4f1ea]/12 text-[#f4f1ea]/65'
            }`}
          >
            <span>{item.label}</span>
            <span>{progress.settings[item.key] ? 'On' : 'Off'}</span>
          </button>
        ))}
      </div>

      <div className="pt-2 border-t border-[#f4f1ea]/10">
        <div className="text-xs text-[#f4f1ea]/65 mb-2">Nostalgia Theme</div>
        {renderThemeGrid()}
      </div>

      <div className="pt-3 border-t border-[#f4f1ea]/10 flex items-center justify-between">
        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="text-xs text-[#f87171] hover:text-[#fca5a5] cursor-pointer"
          >
            Reset saved records
          </button>
        ) : (
          <div className="flex items-center gap-3 text-xs">
            <span className="text-[#f87171]">Clear all best distances?</span>
            <button
              type="button"
              onClick={() => {
                onResetProgress();
                setConfirmReset(false);
              }}
              className="px-2.5 py-1 rounded bg-[#dc2626] text-white font-medium cursor-pointer"
            >
              Confirm
            </button>
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="text-[#f4f1ea]/70 cursor-pointer"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );

  // ===== RUN OVER SUMMARY =====
  if (phase === 'run_over' && runSummary) {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b12]/74 p-4">
        <div className="w-full max-w-md rounded-lg bg-[#141722] border border-[#f4f1ea]/14 p-6 sm:p-7 shadow-2xl animate-screen-reveal">
          <div className="text-xs text-[#f59e0b] font-medium">
            {runSummary.stageReached}
          </div>
          <h2
            className="mt-1 text-4xl font-bold text-[#f4f1ea]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            He slipped out of view
          </h2>

          <div className="mt-5 flex items-baseline gap-6 border-y border-[#f4f1ea]/10 py-4">
            <div>
              <div className="text-xs text-[#f4f1ea]/50">Distance</div>
              <div className="font-mono tabular-nums text-3xl font-semibold text-[#f4f1ea]">
                {runSummary.distance}m
              </div>
            </div>
            <div>
              <div className="text-xs text-[#f4f1ea]/50">
                Best {runSummary.isNewBest ? '(New Record)' : ''}
              </div>
              <div className="font-mono tabular-nums text-xl text-[#fbbf24]">
                {runSummary.bestDistance}m
              </div>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 text-center bg-[#0d0f18] rounded-md p-3">
            <div>
              <div className="font-mono tabular-nums text-base text-[#f4f1ea]">{runSummary.echoes}</div>
              <div className="text-[11px] text-[#f4f1ea]/50">Echoes</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-base text-[#f4f1ea]">{runSummary.wireGrinds}</div>
              <div className="text-[11px] text-[#f4f1ea]/50">Wires</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-base text-[#f4f1ea]">{runSummary.carHops}</div>
              <div className="text-[11px] text-[#f4f1ea]/50">Car Hops</div>
            </div>
            <div>
              <div className="font-mono tabular-nums text-base text-[#f4f1ea]">{runSummary.bestCombo}×</div>
              <div className="text-[11px] text-[#f4f1ea]/50">Combo</div>
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3">
            <button
              type="button"
              onClick={onRestart}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#f59e0b] text-[#11131a] text-sm font-semibold hover:bg-[#fbbf24] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Run Again
            </button>
            <button
              type="button"
              onClick={onExitToMenu}
              className="flex-1 py-2.5 rounded-md bg-[#222636] text-[#f4f1ea] text-sm font-medium hover:bg-[#2c3144] transition-colors cursor-pointer"
            >
              Main Menu
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ===== PAUSE MENU =====
  if (phase === 'paused') {
    return (
      <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#090b12]/72 p-4">
        <div className="w-full max-w-lg max-h-[85vh] overflow-y-auto rounded-lg bg-[#141722] border border-[#f4f1ea]/14 p-6 shadow-2xl animate-screen-reveal">
          <div className="flex items-center justify-between mb-5">
            <h2
              className="text-3xl font-bold text-[#f4f1ea]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {panel === 'settings' ? 'Settings & Themes' : 'Paused'}
            </h2>
            <button
              type="button"
              onClick={() => (panel === 'settings' ? setPanel('home') : onResume())}
              className="p-1.5 text-[#f4f1ea]/65 hover:text-[#f4f1ea] cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {panel === 'settings' ? (
            <>
              {renderSettingsContent()}
              <button
                type="button"
                onClick={() => setPanel('home')}
                className="mt-5 w-full py-2.5 rounded-md bg-[#222636] text-sm font-medium text-[#f4f1ea] hover:bg-[#2c3144] cursor-pointer"
              >
                Back
              </button>
            </>
          ) : (
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full py-2.5 rounded-md bg-[#f59e0b] text-[#11131a] text-sm font-semibold hover:bg-[#fbbf24] transition-colors cursor-pointer"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full py-2.5 rounded-md bg-[#222636] text-[#f4f1ea] text-sm font-medium hover:bg-[#2c3144] transition-colors cursor-pointer"
              >
                Restart Run
              </button>
              <button
                type="button"
                onClick={() => setPanel('settings')}
                className="w-full py-2.5 rounded-md bg-[#222636] text-[#f4f1ea] text-sm font-medium hover:bg-[#2c3144] transition-colors cursor-pointer"
              >
                Themes & Settings
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanel('home');
                  onExitToMenu();
                }}
                className="w-full py-2.5 rounded-md border border-[#f4f1ea]/15 text-[#f4f1ea]/80 text-sm hover:bg-[#f4f1ea]/8 transition-colors cursor-pointer"
              >
                Main Menu
              </button>
            </div>
          )}
        </div>
      </div>
    );
  }

  // ===== MAIN MENU (Framed cleanly over the LIVE car-window power-line runner!) =====
  return (
    <div className="fixed inset-0 z-20 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
      {/* Subtle scrim only behind the left menu column so the runner in the window stays bright */}
      <div className="fixed inset-y-0 left-0 w-full max-w-lg bg-gradient-to-r from-[#080a11]/86 via-[#080a11]/46 to-transparent pointer-events-none" />

      <div className="relative z-10 flex flex-1 items-center">
        {panel === 'home' ? (
          <div className="max-w-md pointer-events-auto animate-screen-reveal">
            <div className="text-xs text-[#f59e0b] font-medium mb-1">
              Best {progress.bestDistanceStory}m · {progress.totalEchoes} Echoes collected
            </div>
            <h1
              className="font-extrabold tracking-tight text-[#f4f1ea] leading-[0.95] drop-shadow-[0_4px_24px_rgba(0,0,0,0.85)]"
              style={{
                fontFamily: 'var(--font-display)',
                fontSize: 'clamp(2.75rem, 6vw, 4.75rem)',
              }}
            >
              The Invisible
              <br />
              Parkour Man
            </h1>
            <p className="mt-3 text-sm text-[#f4f1ea]/78 max-w-sm leading-relaxed">
              Watch from the backseat window. Slow down your vision as he grinds power lines, leaps onto your car roof, and bounds car-to-car down the highway.
            </p>

            <div className="mt-6 flex flex-col gap-2 max-w-[295px]">
              <button
                type="button"
                onClick={() => onStartRun('story')}
                className="flex items-center justify-between px-4 py-3 rounded-md bg-[#f59e0b] text-[#11131a] text-sm font-semibold hover:bg-[#fbbf24] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <Play className="w-4 h-4 fill-current" />
                  Play Story Run
                </span>
                <span className="text-xs opacity-75">Side / Roof / Front</span>
              </button>

              <button
                type="button"
                onClick={() => onStartRun('highway_start')}
                className="flex items-center justify-between px-4 py-2.5 rounded-md bg-[#141824]/90 border border-[#f4f1ea]/14 text-[#f4f1ea] text-sm font-medium hover:bg-[#202638] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <CarFront className="w-4 h-4 text-[#f59e0b]" />
                  Level 2: Roof Hop & Highway
                </span>
              </button>

              <button
                type="button"
                onClick={() => onStartRun('side_endless')}
                className="flex items-center justify-between px-4 py-2.5 rounded-md bg-[#141824]/90 border border-[#f4f1ea]/14 text-[#f4f1ea] text-sm font-medium hover:bg-[#202638] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <InfinityIcon className="w-4 h-4 text-[#fbbf24]" />
                  Endless Side Window
                </span>
              </button>

              {progress.reachedCountryside && (
                <button
                  type="button"
                  onClick={onStartCountryside}
                  className="flex items-center justify-between px-4 py-2.5 rounded-md bg-[#141824]/90 border border-[#f4f1ea]/14 text-[#f4f1ea] text-sm font-medium hover:bg-[#202638] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Trees className="w-4 h-4 text-[#86efac]" />
                    Countryside Checkpoint
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onStartRun('daydream')}
                className="flex items-center justify-between px-4 py-2.5 rounded-md bg-[#141824]/90 border border-[#f4f1ea]/14 text-[#f4f1ea] text-sm font-medium hover:bg-[#202638] transition-colors cursor-pointer"
              >
                <span className="inline-flex items-center gap-2.5">
                  <CloudSun className="w-4 h-4 text-[#7dd3fc]" />
                  Daydream Cruise
                </span>
                <span className="text-[11px] text-[#f4f1ea]/55">Free swap · ∞ Slow-Mo</span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-4 text-xs text-[#f4f1ea]/75">
              <button
                type="button"
                onClick={() => setPanel('themes')}
                className="inline-flex items-center gap-1.5 hover:text-[#f4f1ea] cursor-pointer"
              >
                <Palette className="w-3.5 h-3.5 text-[#f59e0b]" />
                Themes
              </button>
              <button
                type="button"
                onClick={() => setPanel('settings')}
                className="inline-flex items-center gap-1.5 hover:text-[#f4f1ea] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                Settings
              </button>
              <button
                type="button"
                onClick={onReplayIntro}
                className="inline-flex items-center gap-1.5 hover:text-[#f4f1ea] cursor-pointer"
              >
                <Film className="w-3.5 h-3.5" />
                Replay Intro
              </button>
            </div>
          </div>
        ) : (
          <div className="w-full max-w-lg max-h-[82vh] overflow-y-auto rounded-lg bg-[#121520]/95 border border-[#f4f1ea]/14 p-6 pointer-events-auto shadow-2xl animate-screen-reveal">
            <div className="flex items-center justify-between mb-5">
              <h2
                className="text-3xl font-bold text-[#f4f1ea]"
                style={{ fontFamily: 'var(--font-display)' }}
              >
                {panel === 'themes' ? 'Nostalgia Themes' : 'Settings'}
              </h2>
              <button
                type="button"
                onClick={() => setPanel('home')}
                className="p-2 rounded-md text-[#f4f1ea]/70 hover:text-[#f4f1ea] hover:bg-[#f4f1ea]/8 cursor-pointer"
                aria-label="Back"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {panel === 'themes' ? renderThemeGrid() : renderSettingsContent()}
          </div>
        )}
      </div>

      {/* Bottom quick-controls summary */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#f4f1ea]/55">
        <span>Space jump · S/C slide · A/D lanes (Highway) · Hold Shift or F for Slow-Mo Vision</span>
      </div>
    </div>
  );
}
