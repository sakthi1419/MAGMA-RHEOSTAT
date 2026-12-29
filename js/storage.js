const STORAGE_KEY = "magma_rheostat_save_v1";

const DEFAULT_SAVE = {
  unlockedLevel: 1,
  bestScores: {},
  settings: {
    music: true,
    sfx: true,
    showGrid: true,
    showTips: true,
    difficulty: "normal",
  },
};

export function loadSave() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_SAVE);
    const parsed = JSON.parse(raw);
    return {
      unlockedLevel: Math.max(1, Math.min(5, Number(parsed.unlockedLevel) || 1)),
      bestScores: parsed.bestScores && typeof parsed.bestScores === "object" ? parsed.bestScores : {},
      settings: {
        ...DEFAULT_SAVE.settings,
        ...(parsed.settings || {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SAVE);
  }
}

export function writeSave(save) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function recordBestScore(save, levelId, score) {
  const rounded = Math.floor(score);
  const prev = Number(save.bestScores[levelId] || 0);
  if (rounded > prev) {
    save.bestScores[levelId] = rounded;
    writeSave(save);
    return true;
  }
  return false;
}

export function resetSave() {
  const fresh = structuredClone(DEFAULT_SAVE);
  writeSave(fresh);
  return fresh;
}
