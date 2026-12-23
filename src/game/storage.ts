import type { GameSettings, PlayerProgress } from './types';

const STORAGE_KEY = 'invisible_parkour_man_window_v2';

export const DEFAULT_SETTINGS: GameSettings = {
  musicVolume: 0.55,
  sfxVolume: 0.78,
  showHints: true,
  shadows: true,
  reducedMotion: false,
  theme: 'golden_dusk',
};

export function createDefaultProgress(): PlayerProgress {
  return {
    bestDistanceStory: 0,
    bestDistanceEndless: 0,
    bestDistanceHighway: 0,
    bestCombo: 0,
    totalEchoes: 0,
    totalVaults: 0,
    totalWireGrinds: 0,
    totalCarHops: 0,
    reachedHighway: false,
    reachedReturn: false,
    reachedCountryside: false,
    settings: { ...DEFAULT_SETTINGS },
  };
}

export function loadProgress(): PlayerProgress {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProgress();
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const defaults = createDefaultProgress();
    return {
      ...defaults,
      ...parsed,
      settings: {
        ...DEFAULT_SETTINGS,
        ...(parsed.settings ?? {}),
      },
    };
  } catch {
    return createDefaultProgress();
  }
}

export function saveProgress(progress: PlayerProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // ignore storage errors
  }
}

export function clearProgress(): PlayerProgress {
  const fresh = createDefaultProgress();
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore
  }
  return fresh;
}
