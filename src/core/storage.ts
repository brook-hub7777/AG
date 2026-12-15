import { BACK_SKINS, GEAR_SKINS } from "./designTokens";

export type MedalTier = "BRONZE" | "SILVER" | "GOLD";

export interface GearRecord {
  id: number;
  index: number;
  price: number;
  diamond: boolean;
  exists: boolean;
}

export interface BackRecord {
  id: number;
  index: number;
  price: number;
  diamond: boolean;
  exists: boolean;
}

export interface GearSettingsRecord {
  id: number;
  ads: boolean;
  last: number;
  bonus: boolean;
  bonuscount: number;
  bitcoin: number;
  diamond: number;
  games: number;
  gear: number;
  brick: number;
}

export interface PreferenceRecord {
  firstlaunch: boolean;
  bestScore: number;
  countPlayGame: number;
  invertColor: boolean;
  muteSounds: boolean;
  muteMusic: boolean;
  rotate: boolean;
  scoreOn: boolean;
  warningShop: boolean;
  alreadyPostFB: boolean;
  showInter: number;
  unlockedMedals: Partial<Record<MedalTier, boolean>>;
  unlockedCountGames: Record<number, boolean>;
  submittedScores: Record<number, boolean>;
}

const KEYS = {
  gears: "ag_sqlite_gear",
  backs: "ag_sqlite_back",
  settings: "ag_sqlite_gear_settings",
  prefs: "ag_prefs_amazinggear",
} as const;

const DAY_MS = 86_400_000;

function readJson<T>(key: string): T | null {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in restricted sandboxes
  }
}

export function defaultGears(): GearRecord[] {
  return GEAR_SKINS.map((g, i) => ({
    id: i,
    index: g.index,
    price: g.price,
    diamond: g.isDiamond,
    exists: i === 0,
  }));
}

export function defaultBacks(): BackRecord[] {
  return BACK_SKINS.map((b, i) => ({
    id: i,
    index: b.index,
    price: b.price,
    diamond: b.isDiamond,
    exists: i === 0,
  }));
}

export function defaultSettings(now = Date.now()): GearSettingsRecord {
  return {
    id: 1,
    ads: true,
    last: now,
    bonus: true,
    bonuscount: 1,
    bitcoin: 0,
    diamond: 0,
    games: 0,
    gear: 0,
    brick: 0,
  };
}

export function defaultPrefs(): PreferenceRecord {
  return {
    firstlaunch: true,
    bestScore: 0,
    countPlayGame: 0,
    invertColor: false,
    muteSounds: false,
    muteMusic: false,
    rotate: true,
    scoreOn: true,
    warningShop: true,
    alreadyPostFB: false,
    showInter: 0,
    unlockedMedals: {},
    unlockedCountGames: {},
    submittedScores: {},
  };
}

export interface StoreSnapshot {
  gears: GearRecord[];
  backs: BackRecord[];
  settings: GearSettingsRecord;
  prefs: PreferenceRecord;
}

export function initStore(now = Date.now()): StoreSnapshot {
  let gears = readJson<GearRecord[]>(KEYS.gears);
  if (!gears || gears.length === 0) {
    gears = defaultGears();
    writeJson(KEYS.gears, gears);
  }

  let backs = readJson<BackRecord[]>(KEYS.backs);
  if (!backs || backs.length === 0) {
    backs = defaultBacks();
    writeJson(KEYS.backs, backs);
  }

  let settings = readJson<GearSettingsRecord>(KEYS.settings);
  if (!settings) {
    settings = defaultSettings(now);
    writeJson(KEYS.settings, settings);
  } else if (!settings.bonus && now - settings.last > DAY_MS) {
    settings = {
      ...settings,
      bonus: true,
      bonuscount: settings.bonuscount + 1,
    };
    writeJson(KEYS.settings, settings);
  }

  let prefs = readJson<PreferenceRecord>(KEYS.prefs);
  if (!prefs) {
    prefs = defaultPrefs();
    writeJson(KEYS.prefs, prefs);
  }

  // Only an explicit boolean opt-in enables RGB inversion.
  return { gears, backs, settings, prefs: { ...prefs, invertColor: prefs.invertColor === true } };
}

export function saveGears(gears: GearRecord[]): void {
  writeJson(KEYS.gears, gears);
}

export function saveBacks(backs: BackRecord[]): void {
  writeJson(KEYS.backs, backs);
}

export function saveSettings(settings: GearSettingsRecord): void {
  writeJson(KEYS.settings, settings);
}

export function savePrefs(prefs: PreferenceRecord): void {
  writeJson(KEYS.prefs, prefs);
}

export function resetAllStorage(now = Date.now()): StoreSnapshot {
  const fresh: StoreSnapshot = {
    gears: defaultGears(),
    backs: defaultBacks(),
    settings: defaultSettings(now),
    prefs: defaultPrefs(),
  };
  saveGears(fresh.gears);
  saveBacks(fresh.backs);
  saveSettings(fresh.settings);
  savePrefs(fresh.prefs);
  return fresh;
}
