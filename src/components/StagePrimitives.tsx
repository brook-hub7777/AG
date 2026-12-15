import React, { useMemo, useRef, useState } from "react";
import { Sounds } from "../core/sounds";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";

export interface StageRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export function stageRectStyle(
  r: StageRect,
  values: ViewportValues,
  stageHeight = FIXED_HEIGHT
): React.CSSProperties {
  return {
    left: `${(r.x / values.width) * 100}%`,
    bottom: `${(r.y / stageHeight) * 100}%`,
    width: `${(r.width / values.width) * 100}%`,
    height: `${(r.height / stageHeight) * 100}%`,
  };
}

interface AtlasSpriteProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  stageHeight?: number;
  region: string | null;
  x: number;
  y: number;
  width: number;
  height: number;
  invert: boolean;
  alpha?: number;
  rotationDeg?: number;
  visible?: boolean;
  isButton?: boolean;
  pressScale?: number | [number, number];
  playClickSound?: boolean;
  boundsCheckOnRelease?: boolean;
  onClick?: () => void;
  className?: string;
  title?: string;
  children?: React.ReactNode;
}

/**
 * Exact 1:1 equivalent of libGDX Scene2D `Sprite` + `ButtonListener`:
 * - Positioned in bottom-left Y-UP normalized world coordinates (`0..WIDTH`, `0..64.28`)
 * - Scales cleanly around sprite center (`0.9f` over `50ms` for standard buttons)
 * - Plays `Sounds.playButton()` and fires `onClick` on release inside bounds
 */
export const AtlasSprite: React.FC<AtlasSpriteProps> = ({
  atlas,
  values,
  stageHeight = FIXED_HEIGHT,
  region,
  x,
  y,
  width,
  height,
  invert,
  alpha = 1,
  rotationDeg = 0,
  visible = true,
  isButton = false,
  pressScale = 0.9,
  playClickSound = true,
  boundsCheckOnRelease = true,
  onClick,
  className = "",
  title,
  children,
}) => {
  const [pressedInside, setPressedInside] = useState(false);
  const pointerDownRef = useRef(false);
  const elRef = useRef<HTMLDivElement | null>(null);

  const srcUrl = useMemo(() => {
    if (!region) return null;
    return atlas.getDataUrl(region, invert);
  }, [atlas, region, invert]);

  if (!visible) return null;

  const [sx, sy] = Array.isArray(pressScale) ? pressScale : [pressScale, pressScale];
  const activeScaleX = pressedInside ? sx : 1;
  const activeScaleY = pressedInside ? sy : 1;

  const isPointInside = (clientX: number, clientY: number): boolean => {
    const el = elRef.current;
    if (!el) return false;
    const rect = el.getBoundingClientRect();
    return (
      clientX >= rect.left &&
      clientX <= rect.right &&
      clientY >= rect.top &&
      clientY <= rect.bottom
    );
  };

  const interactive = isButton || Boolean(onClick);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive) return;
    e.stopPropagation();
    pointerDownRef.current = true;
    setPressedInside(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointerId
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    setPressedInside(isPointInside(e.clientX, e.clientY));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!pointerDownRef.current) return;
    pointerDownRef.current = false;
    const inside = boundsCheckOnRelease ? isPointInside(e.clientX, e.clientY) : true;
    setPressedInside(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore
    }
    if (inside && onClick) {
      if (playClickSound) {
        Sounds.playButton();
      }
      onClick();
    }
  };

  const handlePointerCancel = () => {
    pointerDownRef.current = false;
    setPressedInside(false);
  };

  const baseStyle: React.CSSProperties = {
    ...stageRectStyle({ x, y, width, height }, values, stageHeight),
    opacity: alpha,
    transform: `scale(${activeScaleX}, ${activeScaleY})${rotationDeg !== 0 ? ` rotate(${-rotationDeg}deg)` : ""}`,
    transition: "transform 50ms linear",
    pointerEvents: interactive ? "auto" : "none",
  };

  return (
    <div
      ref={elRef}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-label={title ?? region ?? undefined}
      onPointerDown={interactive ? handlePointerDown : undefined}
      onPointerMove={interactive ? handlePointerMove : undefined}
      onPointerUp={interactive ? handlePointerUp : undefined}
      onPointerCancel={interactive ? handlePointerCancel : undefined}
      onKeyDown={
        interactive
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (playClickSound) Sounds.playButton();
                onClick?.();
              }
            }
          : undefined
      }
      style={baseStyle}
      className={`absolute origin-center ${interactive ? "cursor-pointer select-none touch-manipulation" : ""} ${className}`}
    >
      {srcUrl && (
        <img
          src={srcUrl}
          alt=""
          draggable={false}
          className="pointer-events-none block h-full w-full object-fill"
        />
      )}
      {children}
    </div>
  );
};

interface AtlasTextNumberProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  prefix: "_" | "b" | "d";
  count: number;
  value: number;
  x: number;
  y: number;
  digitW: number;
  digitH: number;
  invert: boolean;
  posRevers?: boolean;
  showNulls?: boolean;
  betweens?: number;
  visible?: boolean;
  className?: string;
}

/**
 * Exact 1:1 port of `com.venvear.amazinggear.actor.TextNumber` using sliced atlas glyphs (`_0.._9`, `b0..b9`, `d0..d9`).
 */
export const AtlasTextNumber: React.FC<AtlasTextNumberProps> = ({
  atlas,
  values,
  prefix,
  count,
  value,
  x,
  y,
  digitW,
  digitH,
  invert,
  posRevers = false,
  showNulls = false,
  betweens = 1.1,
  visible = true,
  className = "",
}) => {
  if (!visible) return null;

  const cleanVal = Math.max(0, Math.floor(value));
  const padded = String(cleanVal).padStart(count, "0").slice(-Math.max(count, String(cleanVal).length));
  const digits = padded.split("").map((d) => Number(d));
  const step = digitW * betweens;

  const placements: Array<{ key: string; posX: number }> = [];

  if (posRevers) {
    let indexNotNull = digits.length - 1;
    for (let i = 0; i < digits.length; i++) {
      if (digits[i] !== 0) {
        indexNotNull = i;
        break;
      }
    }
    let posX = x;
    for (let i = digits.length - 1; i >= 0; i--) {
      posX -= step;
      placements.push({ key: `${prefix}${digits[i]}`, posX });
      if (i === indexNotNull) break;
    }
  } else {
    let isNotNull = false;
    let posX = x;
    for (let i = 0; i < digits.length; i++) {
      if (showNulls || isNotNull || digits[i] !== 0) {
        isNotNull = true;
        placements.push({ key: `${prefix}${digits[i]}`, posX });
        posX += step;
      }
    }
    if (!isNotNull) {
      placements.push({ key: `${prefix}0`, posX });
    }
  }

  return (
    <>
      {placements.map((item, idx) => (
        <AtlasSprite
          key={`${idx}-${item.key}`}
          atlas={atlas}
          values={values}
          region={item.key}
          x={item.posX}
          y={y}
          width={digitW}
          height={digitH}
          invert={invert}
          className={className}
        />
      ))}
    </>
  );
};

export interface CurrencyPopupEvent {
  id: number;
  kind: "bitcoin" | "diamond";
  delta: number;
}

/**
 * Exact 1:1 port of `BaseMoneyScreen.changeBitcoin` / `changeDiamond` floating +/- delta animation:
 * Pause 0.1s, move down `-4.0` world units over `2.0s`, fade out in final `0.7s`.
 */
export const FloatingCurrencyDelta: React.FC<{
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  invert: boolean;
  anchorX: number;
  anchorY: number;
  kind: "bitcoin" | "diamond";
  delta: number;
  stageHeightPx: number;
}> = ({ atlas, values, invert, anchorX, anchorY, kind, delta, stageHeightPx }) => {
  if (delta === 0) return null;

  const prefix = kind === "bitcoin" ? "b" : "d";
  const count = kind === "bitcoin" ? 6 : 4;
  const digitSize = values.textMoneyInScores;
  const betweens = 1.2;
  const textWidth = digitSize.width * betweens;
  const absDelta = Math.abs(delta);

  let x = anchorX;
  if (kind === "bitcoin") {
    if (absDelta < 100000) x += textWidth;
    if (absDelta < 10000) x += textWidth;
    if (absDelta < 1000) x += textWidth;
    if (absDelta < 100) x += textWidth;
    if (absDelta < 10) x += textWidth;
  } else {
    if (absDelta < 1000) x += textWidth;
    if (absDelta < 100) x += textWidth;
    if (absDelta < 10) x += textWidth;
  }

  const y = anchorY - digitSize.height;
  const dropPx = (4.0 / FIXED_HEIGHT) * Math.max(stageHeightPx, 400);
  const signRegion = `${prefix}${delta > 0 ? "+" : "-"}`;

  return (
    <div
      style={{ "--ag-drop-px": `${dropPx}px` } as React.CSSProperties}
      className="ag-currency-float pointer-events-none absolute inset-0"
    >
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={signRegion}
        x={x - textWidth}
        y={y}
        width={digitSize.width}
        height={digitSize.height}
        invert={invert}
      />
      <AtlasTextNumber
        atlas={atlas}
        values={values}
        prefix={prefix}
        count={count}
        value={absDelta}
        x={x}
        y={y}
        digitW={digitSize.width}
        digitH={digitSize.height}
        invert={invert}
        betweens={betweens}
        showNulls={false}
      />
    </div>
  );
};
