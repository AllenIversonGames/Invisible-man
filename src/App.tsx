import { useEffect, useRef, useState } from 'react';
import { HUD } from './components/HUD';
import { IntroSplash } from './components/IntroSplash';
import { Menus } from './components/Menus';
import { ThemeOverlay } from './components/ThemeOverlay';
import { TunnelChargerOverlay } from './components/TunnelChargerOverlay';
import { ParkourGameEngine } from './game/engine';
import { createDefaultProgress } from './game/storage';
import type {
  GameMode,
  GamePhase,
  GameSettings,
  HudSnapshot,
  PlayerProgress,
  RunSummary,
  ThemeId,
} from './game/types';

const INITIAL_HUD: HudSnapshot = {
  phase: 'intro_phone',
  mode: 'story',
  stage: 'side_powerlines',
  stageLabel: 'Side Window · Power Lines',
  action: 'wire_grind',
  speedMph: 42,
  distance: 0,
  stageProgress: 0,
  focusEnergy: 1,
  slowMoActive: false,
  timeScale: 1,
  echoesRun: 0,
  comboCount: 0,
  comboTimer: 0,
  theme: 'golden_dusk',
  notification: null,
  introProgress: 0,
  gamepadConnected: false,
  contextHint: null,
  highwayLane: 0,
  roofImpact: 0,
  wipersActive: false,
  tunnelPhase: null,
  tunnelProgress: 0,
  backdropMode: 'city',
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<ParkourGameEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('intro_phone');
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [progress, setProgress] = useState<PlayerProgress>(createDefaultProgress);
  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;

    const engine = new ParkourGameEngine(el, {
      onHudUpdate: (snapshot) => setHud(snapshot),
      onPhaseChange: (nextPhase) => setPhase(nextPhase),
      onProgressChange: (nextProgress) => setProgress({ ...nextProgress }),
      onRunComplete: (summary) => setRunSummary(summary),
    });

    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStartRun = (mode: GameMode) => {
    setRunSummary(null);
    engineRef.current?.startRun(mode);
  };

  const handleSelectTheme = (theme: ThemeId) => {
    engineRef.current?.applyTheme(theme);
  };

  const handleUpdateSettings = (partial: Partial<GameSettings>) => {
    engineRef.current?.updateSettings(partial);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0b0d14]">
      {/* Isolated WebGL canvas container */}
      <div ref={mountRef} className="fixed inset-0 w-full h-full" />

      {/* Nostalgia visual overlay + rain + Slow-Mo focus vignette */}
      <ThemeOverlay
        theme={hud.theme}
        slowMoActive={hud.slowMoActive}
        timeScale={hud.timeScale}
        roofImpact={hud.roofImpact}
      />

      {/* Opening phone dying to backseat car window and power line sprint */}
      <IntroSplash
        phase={phase}
        progress={hud.introProgress}
        onAdvance={() => engineRef.current?.advanceIntroPhase()}
        onSkip={() => engineRef.current?.skipIntro()}
      />

      <TunnelChargerOverlay
        tunnelPhase={phase === 'playing' ? hud.tunnelPhase : null}
        progress={hud.tunnelProgress}
        onAdvance={() => engineRef.current?.advanceTunnelPhase()}
      />

      {/* In-game HUD */}
      <HUD
        hud={hud}
        showHints={progress.settings.showHints}
        onPause={() => engineRef.current?.togglePause()}
        onRestart={() => handleStartRun(hud.mode)}
        onToggleSlowMo={() => engineRef.current?.toggleSlowMo()}
        onSelectTheme={handleSelectTheme}
        onJump={() => engineRef.current?.triggerMobileJump()}
        onSlide={() => engineRef.current?.triggerMobileSlide()}
        onLaneShift={(dir) => engineRef.current?.shiftHighwayLane(dir)}
        onSwitchDaydreamArea={(area) => engineRef.current?.switchDaydreamArea(area)}
      />

      {/* Menus, Theme picker, Settings, Pause & Summary */}
      <Menus
        phase={phase}
        progress={progress}
        runSummary={runSummary}
        onStartRun={handleStartRun}
        onResume={() => engineRef.current?.togglePause()}
        onRestart={() => handleStartRun(hud.mode)}
        onExitToMenu={() => engineRef.current?.enterMenu()}
        onReplayIntro={() => engineRef.current?.replayIntro()}
        onSelectTheme={handleSelectTheme}
        onUpdateSettings={handleUpdateSettings}
        onResetProgress={() => engineRef.current?.resetAllProgress()}
        onStartCountryside={() => {
          setRunSummary(null);
          engineRef.current?.startFromCountrysideCheckpoint();
        }}
      />
    </div>
  );
}
