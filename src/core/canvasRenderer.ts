import type { RectSnapshot } from "../engine/gameSimulation";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";
import { BRICK_CYCLE_COLORS, UI_COLORS, themeColor, themeRgba } from "./designTokens";
import type { ViewportValues } from "./values";

/** World-to-canvas transform helpers (World Y-UP `0..64.28` -> Canvas Y-DOWN). */
export interface CanvasTransform {
  pxPerUnit: number;
  toX: (worldX: number) => number;
  toY: (worldYTopEdge: number) => number;
  toCenterY: (worldCenterY: number) => number;
}

export function createCanvasTransform(
  canvasWidthPx: number,
  worldWidth: number,
  worldHeight: number
): CanvasTransform {
  const pxPerUnit = canvasWidthPx / worldWidth;
  return {
    pxPerUnit,
    toX: (wx) => wx * pxPerUnit,
    toY: (wy) => (worldHeight - wy) * pxPerUnit,
    toCenterY: (wy) => (worldHeight - wy) * pxPerUnit,
  };
}

/**
 * Draws a sliced atlas sprite matching libGDX `Sprite.draw()` centered scaling & rotation.
 */
export function drawAtlasSprite(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  atlas: SlicedTextureAtlas,
  regionName: string,
  worldX: number,
  worldBottomY: number,
  worldW: number,
  worldH: number,
  invertColors: boolean,
  opts?: { alpha?: number; rotationDeg?: number; scale?: number }
): void {
  const imgCanvas = atlas.getCanvas(regionName, invertColors);
  if (!imgCanvas) return;

  const scale = opts?.scale ?? 1.0;
  const alpha = opts?.alpha ?? 1.0;
  const rotDeg = opts?.rotationDeg ?? 0;

  let drawX = worldX;
  let drawY = worldBottomY;
  if (scale !== 1.0) {
    drawX += ((1.0 - scale) / 2.0) * worldW;
    drawY += ((1.0 - scale) / 2.0) * worldH;
  }

  const wPx = worldW * scale * t.pxPerUnit;
  const hPx = worldH * scale * t.pxPerUnit;
  const pxLeft = t.toX(drawX);
  const pxTop = t.toY(drawY + worldH * scale);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  if (alpha < 1.0) {
    ctx.globalAlpha = alpha;
  }
  if (rotDeg !== 0) {
    const cx = pxLeft + wPx / 2;
    const cy = pxTop + hPx / 2;
    ctx.translate(cx, cy);
    // LibGDX Y-up +angle is CCW; Canvas Y-down +angle is CW -> negate
    ctx.rotate((-rotDeg * Math.PI) / 180);
    ctx.drawImage(imgCanvas, -wPx / 2, -hPx / 2, wPx, hPx);
  } else {
    ctx.drawImage(imgCanvas, pxLeft, pxTop, wPx, hPx);
  }
  ctx.restore();
}

/**
 * Fallback 12-tooth hollow ring gear (used only if atlas hasn't resolved yet).
 */
export function drawGearShape(
  ctx: CanvasRenderingContext2D,
  cxPx: number,
  cyPx: number,
  radiusPx: number,
  rotationDeg: number,
  fillColor: string,
  alpha = 1.0
): void {
  const teeth = 12;
  const outerR = radiusPx;
  const rootR = radiusPx * 0.77;
  const innerHoleR = radiusPx * 0.54;
  const pitch = (Math.PI * 2) / teeth;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cxPx, cyPx);
  ctx.rotate((-rotationDeg * Math.PI) / 180);

  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const base = i * pitch;
    const a0 = base - pitch * 0.24;
    const a1 = base - pitch * 0.16;
    const a2 = base + pitch * 0.16;
    const a3 = base + pitch * 0.24;
    const a4 = base + pitch * 0.76;

    if (i === 0) {
      ctx.moveTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    } else {
      ctx.lineTo(Math.cos(a0) * rootR, Math.sin(a0) * rootR);
    }
    ctx.lineTo(Math.cos(a1) * outerR, Math.sin(a1) * outerR);
    ctx.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    ctx.lineTo(Math.cos(a3) * rootR, Math.sin(a3) * rootR);
    ctx.lineTo(Math.cos(a4) * rootR, Math.sin(a4) * rootR);
  }
  ctx.closePath();

  ctx.moveTo(innerHoleR, 0);
  ctx.arc(0, 0, innerHoleR, 0, Math.PI * 2, true);

  ctx.fillStyle = fillColor;
  ctx.fill("evenodd");
  ctx.restore();
}

/** Both bars and squares use the immutable color captured for this row. */
export function drawObstacles(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  parts: readonly RectSnapshot[],
  invert: boolean
): void {
  for (const part of parts) {
    if (!part.visible) continue;
    const color = themeColor(BRICK_CYCLE_COLORS[part.colorIndex], invert);
    drawWorldRect(ctx, t, part.x, part.y, part.width, part.height, color);
  }
}

export function drawWorldRect(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  worldX: number,
  worldBottomY: number,
  worldW: number,
  worldH: number,
  fillStyle: string
): void {
  const pxX = t.toX(worldX);
  const pxY = t.toY(worldBottomY + worldH);
  const pxW = worldW * t.pxPerUnit;
  const pxH = worldH * t.pxPerUnit;
  ctx.fillStyle = fillStyle;
  ctx.fillRect(pxX, pxY, pxW, pxH);
}

/**
 * Draws top-left `pause` atlas button (`6.2 x 6.2` at `x = 0, y = 64.28 - 6.2`) or vector fallback.
 */
export function drawPauseIcon(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  values: ViewportValues,
  invertColors: boolean,
  scale = 1.0,
  atlas?: SlicedTextureAtlas | null
): void {
  const w = values.btnPause.width;
  const h = values.btnPause.height;
  const y = values.height - h;

  if (atlas && atlas.hasRegion("pause")) {
    drawAtlasSprite(ctx, t, atlas, "pause", 0, y, w, h, invertColors, { scale });
    return;
  }

  const cx = t.toX(w / 2);
  const cy = t.toY(values.height - h / 2);
  const r = w * 0.27 * t.pxPerUnit * scale;
  const ink = themeColor(UI_COLORS.primaryInk, invertColors);

  ctx.save();
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;
  ctx.lineWidth = Math.max(1.5, r * 0.14);

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const barW = r * 0.22;
  const barH = r * 0.85;
  const gap = r * 0.22;
  ctx.fillRect(cx - gap / 2 - barW, cy - barH / 2, barW, barH);
  ctx.fillRect(cx + gap / 2, cy - barH / 2, barW, barH);
  ctx.restore();
}

/**
 * Exact 1:1 port of `TextNumber.draw()` using sliced `_0.._9` / `b0..b9` / `d0..d9` atlas glyphs.
 */
export function drawScoreNumber(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  values: ViewportValues,
  score: number,
  invertColors: boolean,
  atlas?: SlicedTextureAtlas | null
): void {
  const cleanScore = Math.max(0, Math.floor(score));
  const digitW = values.textScore.width;
  const digitH = values.textScore.height;
  const betweens = 1.1; // TextNumber default
  const stepX = digitW * betweens;
  const rightAnchorX = values.width - 1.2; // GameScreen: WIDTH - 1.2f
  const bottomY = values.height - digitH - 1.5; // GameScreen: 64.28 - TEXT_SCORE.height - 1.5

  if (atlas && atlas.hasRegion("_0")) {
    const str = String(cleanScore);
    let posX = rightAnchorX;
    for (let i = str.length - 1; i >= 0; i--) {
      posX -= stepX;
      drawAtlasSprite(ctx, t, atlas, `_${str[i]}`, posX, bottomY, digitW, digitH, invertColors);
    }
    return;
  }

  const text = String(cleanScore);
  const ink = themeColor(UI_COLORS.primaryInk, invertColors);
  ctx.save();
  ctx.fillStyle = ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = digitH * t.pxPerUnit * 1.12;
  ctx.font = `900 ${fontSize}px ui-sans-serif, system-ui, sans-serif`;

  for (let i = 0; i < text.length; i++) {
    const ch = text[text.length - 1 - i];
    const slotX = rightAnchorX - (i + 1) * stepX + digitW / 2;
    const slotCenterY = bottomY + digitH / 2;
    ctx.fillText(ch, t.toX(slotX), t.toCenterY(slotCenterY));
  }
  ctx.restore();
}

export interface FingerCueState {
  visible: boolean;
  isLeft: boolean;
  progress: number; // 0..1 within slide (0..0.5s)
  showTapRipple: boolean;
}

/**
 * Draws tutorial overlays (`help1`, `help2`, 50% ghost gears, and `finger`/`tap` animated cues)
 * using real sliced atlas textures from `data.atlas` when available.
 */
export function drawTutorialOverlays(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  values: ViewportValues,
  gearColor: string,
  gearRegionKey: string,
  invertColors: boolean,
  showStaticHelp: boolean,
  leftCue: FingerCueState,
  rightCue: FingerCueState,
  atlas?: SlicedTextureAtlas | null
): void {
  if (showStaticHelp) {
    const help1X = (values.width - values.help1.width) / 2.0;
    const help1Y = 33.51;
    const help2X = (values.width - values.help2.width) / 2.0;
    const help2Y = 25.04;

    if (atlas && atlas.hasRegion("help1") && atlas.hasRegion("help2")) {
      drawAtlasSprite(ctx, t, atlas, "help1", help1X, help1Y, values.help1.width, values.help1.height, invertColors);
      drawAtlasSprite(ctx, t, atlas, "help2", help2X, help2Y, values.help2.width, values.help2.height, invertColors);

      // 50% alpha ghost gears (`helpGearLeft`, `helpGearRight`)
      drawAtlasSprite(ctx, t, atlas, gearRegionKey, help1X + 0.55, help1Y + 3.71, values.gear, values.gear, invertColors, { alpha: 0.5 });
      drawAtlasSprite(ctx, t, atlas, gearRegionKey, help1X + 20.7, help1Y + 3.71, values.gear, values.gear, invertColors, { alpha: 0.5 });
    } else {
      // Fallback vector guides
      ctx.save();
      const arcColor = themeColor(UI_COLORS.tutorialArcs, invertColors);
      ctx.strokeStyle = arcColor;
      ctx.lineWidth = Math.max(1.5, 0.16 * t.pxPerUnit);
      ctx.setLineDash([0.35 * t.pxPerUnit, 0.35 * t.pxPerUnit]);

      const startX = values.width / 2;
      const startY = help1Y;
      const leftEndX = help1X + 0.55 + values.gear / 2;
      const rightEndX = help1X + 20.7 + values.gear / 2;
      const endY = help1Y + 3.71 + values.gear / 2;
      const peakY = help1Y + values.help1.height - 0.3;

      ctx.beginPath();
      ctx.moveTo(t.toX(startX), t.toY(startY));
      ctx.quadraticCurveTo(t.toX((startX + leftEndX) / 2 - 1.5), t.toY(peakY + 4.0), t.toX(leftEndX), t.toY(endY));
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(t.toX(startX), t.toY(startY));
      ctx.quadraticCurveTo(t.toX((startX + rightEndX) / 2 + 1.5), t.toY(peakY + 4.0), t.toX(rightEndX), t.toY(endY));
      ctx.stroke();
      ctx.restore();

      const ghostColor = themeColor(gearColor, invertColors);
      drawGearShape(ctx, t.toX(leftEndX), t.toCenterY(endY), (values.gear / 2) * t.pxPerUnit, 0, ghostColor, 0.5);
      drawGearShape(ctx, t.toX(rightEndX), t.toCenterY(endY), (values.gear / 2) * t.pxPerUnit, 0, ghostColor, 0.5);
    }
  }

  for (const cue of [leftCue, rightCue]) {
    if (!cue.visible) continue;
    drawAnimatedFingerCue(ctx, t, values, cue, invertColors, atlas);
  }
}

function drawAnimatedFingerCue(
  ctx: CanvasRenderingContext2D,
  t: CanvasTransform,
  values: ViewportValues,
  cue: FingerCueState,
  invertColors: boolean,
  atlas?: SlicedTextureAtlas | null
): void {
  const fw = values.helpFinger.width;
  const fh = values.helpFinger.height;
  const clamped = Math.min(1, Math.max(0, cue.progress));
  const ease = 1 - (1 - clamped) * (1 - clamped);

  const endX = cue.isLeft ? values.width / 3.0 - fw : (values.width * 2.0) / 3.0;
  const startX = cue.isLeft ? endX - fw * 0.75 : endX + fw * 0.75;
  const endY = values.width / 4.0;
  const startY = endY - fh * 0.65;

  const fx = startX + (endX - startX) * ease;
  const fy = startY + (endY - startY) * ease;

  const fingerRegion = cue.isLeft ? "finger_left" : "finger";
  const tapRegion = cue.isLeft ? "tap_left" : "tap";

  if (atlas && atlas.hasRegion(fingerRegion)) {
    drawAtlasSprite(ctx, t, atlas, fingerRegion, fx, fy, fw, fh, invertColors);
    if (cue.showTapRipple && atlas.hasRegion(tapRegion)) {
      const tapX = cue.isLeft ? fx + fw + 1.3 - values.helpTap.width : fx - 1.3;
      const tapY = fy + 4.8;
      drawAtlasSprite(ctx, t, atlas, tapRegion, tapX, tapY, values.helpTap.width, values.helpTap.height, invertColors);
    }
    return;
  }

  const handFill = themeColor("#FFFFFF", invertColors);
  const handStroke = themeColor("#000000", invertColors);
  const u = t.pxPerUnit;

  if (cue.showTapRipple) {
    const tapX = cue.isLeft ? fx + fw + 1.3 - values.helpTap.width : fx - 1.3;
    const tapY = fy + 4.8;
    const cx = t.toX(tapX + values.helpTap.width / 2);
    const cy = t.toCenterY(tapY + values.helpTap.height / 2);
    const arcStart = cue.isLeft ? Math.PI * 1.05 : Math.PI * 0.75;
    const arcEnd = cue.isLeft ? Math.PI * 2.25 : Math.PI * 1.95;
    ctx.save();
    ctx.strokeStyle = handStroke;
    ctx.lineWidth = Math.max(1.5, 0.22 * u);
    ctx.lineCap = "round";
    for (let ring = 0; ring < 2; ring++) {
      const rr = (1.1 + ring * 0.9) * u;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, arcStart, arcEnd);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  const basePxX = t.toX(fx + fw * 0.5);
  const basePxY = t.toCenterY(fy + fh * 0.5);
  ctx.translate(basePxX, basePxY);
  if (cue.isLeft) {
    ctx.scale(-1, 1);
  }
  const s = fh * u * 0.42;
  ctx.rotate(-0.45);
  ctx.fillStyle = handFill;
  ctx.strokeStyle = handStroke;
  ctx.lineWidth = Math.max(1.5, 0.22 * u);
  ctx.lineJoin = "round";

  ctx.beginPath();
  ctx.moveTo(-0.22 * s, -0.95 * s);
  ctx.lineTo(0.18 * s, -0.95 * s);
  ctx.lineTo(0.22 * s, -0.15 * s);
  ctx.lineTo(0.68 * s, -0.1 * s);
  ctx.quadraticCurveTo(0.85 * s, 0.25 * s, 0.72 * s, 0.75 * s);
  ctx.lineTo(-0.45 * s, 0.85 * s);
  ctx.quadraticCurveTo(-0.75 * s, 0.45 * s, -0.45 * s, 0.1 * s);
  ctx.lineTo(-0.22 * s, -0.15 * s);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function drawCurtainOverlay(
  ctx: CanvasRenderingContext2D,
  widthPx: number,
  heightPx: number,
  alpha: number
): void {
  if (alpha <= 0.001) return;
  ctx.save();
  // Normal: blackBack (black). Inverted: 1 - backWhite (still black).
  ctx.fillStyle = themeRgba(0, 0, 0, Math.min(1, Math.max(0, alpha)), false);
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.restore();
}
