export interface SpriteSize {
  width: number;
  height: number;
}

export interface ViewportValues {
  width: number;
  height: number;
  back: SpriteSize;
  gear: number;
  gravity: number;
  impulseX: number;
  impulseY: number;
  velocityDown: number;
  rotateAngle: number;
  rotateTime: number;
  alphaTime: number;
  brickHeight: number;
  brickPosMin: number;
  brickDistance: number;
  brickScoreWidth: number;
  brickWidth: number;
  brickQuad: number;
  leftWall: number;
  rightWall: number;
  logo: SpriteSize;
  btnHome: SpriteSize;
  settings: SpriteSize;
  help: SpriteSize;
  help1: SpriteSize;
  help2: SpriteSize;
  helpFinger: SpriteSize;
  helpTap: SpriteSize;
  btnPause: SpriteSize;
  textScore: SpriteSize;
  gameOver: SpriteSize;
  scores: SpriteSize;
  scoresTable: SpriteSize;
  medal: SpriteSize;
  btnBelowTable: SpriteSize;
  btnBigPlay: SpriteSize;
  btnBelowTable2: SpriteSize;
  btnLeaderboard: SpriteSize;
  patch: SpriteSize;
  best: SpriteSize;
  textBest: SpriteSize;
  shopText: SpriteSize;
  shopTable: SpriteSize;
  shopTableTop: SpriteSize;
  shopTableWall: SpriteSize;
  shopTableBottom: SpriteSize;
  shopItemsSize: SpriteSize;
  shopPatchTop: SpriteSize;
  shopPatchBottom: SpriteSize;
  shopScrollButton: SpriteSize;
  shopTabGear: SpriteSize;
  shopTabBrick: SpriteSize;
  shopTabShop: SpriteSize;
  shopTabWidth: number;
  shopTab: SpriteSize;
  shopTabSelector: SpriteSize;
  shopItem: SpriteSize;
  shopItemGear: SpriteSize;
  shopItemPositionX: number;
  shopItemPositionY: number;
  shopItemPositionYMax: number;
  shopItemTab3: SpriteSize;
  shopItemPadding: number;
  shopItemPositionYTab3: number;
  textMoneyInScores: SpriteSize;
  textMoneyInBonus: SpriteSize;
  textMoneyInItem: SpriteSize;
  warning: SpriteSize;
  dialogBuyTable: SpriteSize;
  dialogBuyText: SpriteSize;
  dialogBuyBtn: SpriteSize;
  bonusText: SpriteSize;
  bonusBtn: SpriteSize;
}

const sz = (width: number, height: number): SpriteSize => ({ width, height });

export const FIXED_HEIGHT = 64.28;
export const DEFAULT_WIDTH = 38.57;

// The widest menu row has two home-sized buttons, a 3-unit gap and 1.5 units per edge.
const HOME_BUTTON_WIDTH = 15.035;
export const MENU_MIN_WIDTH = HOME_BUTTON_WIDTH * 2 + 3 + 2 * 1.5;

export function menuHeight(width: number, height: number): number {
  return Math.min(height, width * FIXED_HEIGHT / MENU_MIN_WIDTH);
}
export const GRAVITY = -150.0;
export const IMPULSE_X = 70.0;
export const IMPULSE_Y = 440.0;
export const VELOCITY_DOWN = -16.0;
export const ROTATE_ANGLE = 400.0;
export const ROTATE_TIME = 1.0;
export const ALPHA_TIME = 0.27;

/**
 * Computes portrait normalized world dimensions matching LibGDX `Values.init(w, h, russian)`.
 * Vertical world span is fixed at `64.28` units; horizontal span scales by pixel aspect ratio.
 */
export function computeViewportValues(
  pixelWidth: number,
  pixelHeight: number,
  russian = false
): ViewportValues {
  const width = pixelHeight > 0 ? (pixelWidth / pixelHeight) * FIXED_HEIGHT : DEFAULT_WIDTH;
  const gear = 3.0;
  const brickHeight = Math.fround(3.931);
  const brickPosMin = Math.fround(brickHeight * Math.fround(1.2)); // 4.7172
  // Values.<clinit>: DEX 0x4208233a + BRICK_HEIGHT / 2 (clear space between bars).
  const brickDistance = Math.fround(Math.fround(34.0344) + brickHeight / 2);
  const brickScoreWidth = 13.0;
  const brickWidth = width - brickScoreWidth;
  const brickQuad = Math.fround(2.62);
  const leftWall = 0.01;
  const rightWall = width - gear - 0.01;

  const btnHome = sz(HOME_BUTTON_WIDTH, 4.321);
  const shopTable = sz(32.03, 40.74);
  const shopTableTop = sz(32.03, 2.0);
  const shopTableBottom = sz(32.03, 2.0);
  const shopItemsSize = sz(shopTable.width, shopTable.height - shopTableTop.height - shopTableBottom.height);
  const shopTabWidth = 10.676;
  const shopItem = sz(10.176, 10.176);
  const shopItemTab3 = sz(31.05, 5.0);
  const shopItemPadding = (shopItemsSize.height - shopItemTab3.height * 6.0) / 7.0;

  return {
    width,
    height: FIXED_HEIGHT,
    back: sz(width, FIXED_HEIGHT),
    gear,
    gravity: GRAVITY,
    impulseX: IMPULSE_X,
    impulseY: IMPULSE_Y,
    velocityDown: VELOCITY_DOWN,
    rotateAngle: ROTATE_ANGLE,
    rotateTime: ROTATE_TIME,
    alphaTime: ALPHA_TIME,
    brickHeight,
    brickPosMin,
    brickDistance,
    brickScoreWidth,
    brickWidth,
    brickQuad,
    leftWall,
    rightWall,
    logo: sz(24.146, 10.68),
    btnHome,
    settings: sz(3.5356, 3.5356),
    help: sz(24.28, 19.6),
    help1: sz(24.28, 11.133),
    help2: sz(24.28, 3.03),
    helpFinger: sz(7.535, 7.749),
    helpTap: sz(4.821, 4.214),
    btnPause: sz(6.2, 6.2),
    textScore: sz(2.0, 2.6),
    gameOver: russian ? sz(29.927, 8.285) : sz(27.499, 3.7141),
    scores: russian ? sz(29.213, 3.2141) : sz(17.82, 3.7141),
    scoresTable: sz(27.5, 19.0),
    medal: sz(6.07, 6.07),
    btnBelowTable: sz(btnHome.width * 1.1, btnHome.height * 1.1),
    btnBigPlay: sz(31.82, 5.143),
    btnBelowTable2: sz(10.2852, 3.8889),
    btnLeaderboard: sz(8.6139, 3.8889),
    patch: sz(14.0, 12.0),
    best: russian ? sz(12.464, 1.64) : sz(3.857, 1.286),
    textBest: sz(4.23, 5.5),
    shopText: russian ? sz(23.07, 3.2141) : sz(12.535, 3.923),
    shopTable,
    shopTableTop,
    shopTableWall: sz(0.1071, 33.028),
    shopTableBottom,
    shopItemsSize,
    shopPatchTop: sz(32.03, 15.626),
    shopPatchBottom: sz(32.03, 15.626),
    shopScrollButton: sz(10.821, 3.107),
    shopTabGear: sz(2.607, 2.607),
    shopTabBrick: sz(5.142, 2.5),
    shopTabShop: sz(9.1602, 2.82843),
    shopTabWidth,
    shopTab: sz(shopTabWidth, 2.0),
    shopTabSelector: sz(shopTabWidth, 0.3),
    shopItem,
    shopItemGear: sz(7.1232, 7.1232),
    shopItemPositionX: (shopTable.width - shopItem.width * 3.0) / 2.0, // 0.751
    shopItemPositionY: shopItemsSize.height - 0.75 - shopItem.height, // 25.814
    shopItemPositionYMax: shopItemsSize.height - 1.5 - shopItem.width * 3.0, // 4.712
    shopItemTab3,
    shopItemPadding, // ~0.962857
    shopItemPositionYTab3: shopItemsSize.height - shopItemPadding - shopItemTab3.height, // ~30.77714
    textMoneyInScores: sz(1.4, 2.1),
    textMoneyInBonus: sz(1.6, 2.4),
    textMoneyInItem: sz(1.2, 1.8),
    warning: sz(1.0, 4.357),
    dialogBuyTable: sz(27.499, 18.999),
    dialogBuyText: sz(23.213, 7.856),
    dialogBuyBtn: sz(12.0, 4.8),
    bonusText: russian ? sz(17.82, 4.535) : sz(16.714, 1.9285),
    bonusBtn: sz(26.106, 4.214),
  };
}
