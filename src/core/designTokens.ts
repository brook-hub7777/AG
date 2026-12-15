export const UI_COLORS = {
  primaryCanvas: "#F8F8F8",
  primaryInk: "#1A1A1A",
  secondaryInk: "#202020",
  cardBorder: "#161616",
  cardBorderRight: "#191919",
  cardShadow: "#989898",
  warning: "#FF0000",
  settingsAccent: "#DD3A24",
  tutorialArcs: "#AAAAAA",
  tutorialTriangles: "#FE4445",
  playButton: "#93CB65",
  playBigButton: "#94CA63",
  bonusButton: "#94CA63",
  rateButton: "#EB5D49",
  scoresHomeButton: "#80A3FB",
  shopButton: "#A26EBC",
  leaderboardButton: "#985EB5",
  shareButton: "#73CBEF",
  goldDigit: "#FECA3A",
  diamondDigit: "#00A0DF",
  medalBronze: "#CD7F32",
  medalSilver: "#C0C0C0",
  medalGold: "#FFD700",
} as const;

export const GEAR_SKINS = [
  { index: 0, key: "gear_black", name: "Obsidian", color: UI_COLORS.primaryInk, price: 0, isDiamond: false },
  { index: 1, key: "gear_blue", name: "Cobalt", color: "#3A86F7", price: 1000, isDiamond: false },
  { index: 2, key: "gear_fiolet", name: "Violet", color: "#9915DE", price: 10000, isDiamond: false },
  { index: 3, key: "gear_yellow", name: "Solar", color: "#F9FB1B", price: 15000, isDiamond: false },
  { index: 4, key: "gear_red", name: "Crimson", color: "#CD0B0B", price: 2, isDiamond: true },
  { index: 5, key: "gear_green", name: "Venom", color: "#5ADB14", price: 4, isDiamond: true },
] as const;

export const BACK_SKINS = [
  { index: 0, key: "back_white", name: "Pure White", color: UI_COLORS.primaryCanvas, price: 0, isDiamond: false },
  { index: 1, key: "back_grey", name: "Stone", color: "#B2B2B2", price: 1000, isDiamond: false },
  { index: 2, key: "back_blue", name: "Glacier", color: "#B2FFFC", price: 5000, isDiamond: false },
  { index: 3, key: "back_fiolet", name: "Lavender", color: "#F0B2FF", price: 10000, isDiamond: false },
  { index: 4, key: "back_blue_dark", name: "Periwinkle", color: "#B2BBFF", price: 15000, isDiamond: false },
  { index: 5, key: "back_yellow", name: "Cream", color: "#FFFCB2", price: 20000, isDiamond: false },
  { index: 6, key: "back_red", name: "Rose", color: "#FFB2B2", price: 30000, isDiamond: false },
  { index: 7, key: "back_orange", name: "Peach", color: "#FFD4B2", price: 2, isDiamond: true },
  { index: 8, key: "back_green", name: "Mint", color: "#BCF7C3", price: 4, isDiamond: true },
] as const;

/** Exact 5-color cycle for bricks/quads: `((score + 2) % 20) / 4`. */
export const BRICK_CYCLE_COLORS = [
  "#6FA6FF", // brick_blue
  "#AA5EB9", // brick_fiolet
  "#FF5D3F", // brick_red
  "#CEC100", // brick_gold
  "#31CC7C", // brick_green
] as const;

export const BRICK_REGION_NAMES = [
  "brick_blue",
  "brick_fiolet",
  "brick_red",
  "brick_gold",
  "brick_green",
] as const;

/**
 * Replicates the original GLSL fragment shader color inversion:
 * `texColor.rgb = 1.0 - texColor.rgb;`
 */
export function invertHex(hex: string): string {
  const clean = hex.startsWith("#") ? hex.slice(1) : hex;
  if (clean.length !== 6) return hex;
  const r = 255 - parseInt(clean.slice(0, 2), 16);
  const g = 255 - parseInt(clean.slice(2, 4), 16);
  const b = 255 - parseInt(clean.slice(4, 6), 16);
  const toHex = (n: number) => n.toString(16).padStart(2, "0").toUpperCase();
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function themeColor(hex: string, invertColors: boolean): string {
  return invertColors ? invertHex(hex) : hex;
}

export function themeRgba(r: number, g: number, b: number, a: number, invertColors: boolean): string {
  if (!invertColors) return `rgba(${r}, ${g}, ${b}, ${a})`;
  return `rgba(${255 - r}, ${255 - g}, ${255 - b}, ${a})`;
}
