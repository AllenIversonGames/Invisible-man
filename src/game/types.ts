export type GamePhase =
  | 'intro_phone'
  | 'intro_window'
  | 'intro_powerline'
  | 'menu'
  | 'playing'
  | 'paused'
  | 'run_over';

export type GameMode = 'story' | 'side_endless' | 'highway_start' | 'daydream';

export type StageKind =
  | 'side_powerlines'     // Level 1: Left side window, power lines, rooftops, fences
  | 'transition_to_front' // Invisible man jumps onto your car roof, camera rotates to front windshield
  | 'front_highway'       // Level 2: Front windshield, jump car-to-car across 3 lanes
  | 'transition_to_side'  // Invisible man leaps off lead truck back to power lines, camera rotates to side window
  | 'side_return';        // Level 3+: Fast skyline power lines, billboards, alternating high/low wires

export type ThemeId = 'golden_dusk' | 'rainy_night' | 'vhs_2004' | 'amber_childhood' | 'early_dawn';

export type SurfaceType = 'wire' | 'roof' | 'wood' | 'metal' | 'car' | 'asphalt' | 'fence';

export type ParkourAction =
  | 'idle'
  | 'run'
  | 'sprint'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'vault'
  | 'slide'
  | 'wire_grind'
  | 'car_hop'
  | 'roof_stomp'
  | 'roll'
  | 'lane_shift';

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  swatch: string;
  skyTop: number;
  skyMid: number;
  skyHorizon: number;
  skyGlow: number;
  fogColor: number;
  fogDensity: number;
  keyLightColor: number;
  keyLightIntensity: number;
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  lampColor: number;
  hasRain: boolean;
  hasWipers: boolean;
  overlayClass: string;
}

export interface GameSettings {
  musicVolume: number;
  sfxVolume: number;
  showHints: boolean;
  shadows: boolean;
  reducedMotion: boolean;
  theme: ThemeId;
}

export interface PlayerProgress {
  bestDistanceStory: number;
  bestDistanceEndless: number;
  bestDistanceHighway: number;
  bestCombo: number;
  totalEchoes: number;
  totalVaults: number;
  totalWireGrinds: number;
  totalCarHops: number;
  reachedHighway: boolean;
  reachedReturn: boolean;
  settings: GameSettings;
}

export interface RunSummary {
  mode: GameMode;
  distance: number;
  isNewBest: boolean;
  bestDistance: number;
  echoes: number;
  vaults: number;
  wireGrinds: number;
  carHops: number;
  bestCombo: number;
  stageReached: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  mode: GameMode;
  stage: StageKind;
  stageLabel: string;
  action: ParkourAction;
  speedMph: number;
  distance: number;
  stageProgress: number; // 0 to 1
  focusEnergy: number; // 0 to 1 for slow-mo vision
  slowMoActive: boolean;
  timeScale: number;
  echoesRun: number;
  comboCount: number;
  comboTimer: number;
  theme: ThemeId;
  notification: { title: string; detail?: string; id: number } | null;
  introProgress: number;
  gamepadConnected: boolean;
  contextHint: string | null;
  highwayLane: number; // -1, 0, 1
  roofImpact: number; // 0..1 visual dust/shake trigger when landing on your car roof
  wipersActive: boolean;
}
