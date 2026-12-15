import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AtlasSprite } from "../components/StagePrimitives";
import {
  drawAtlasSprite,
  drawCurtainOverlay,
  drawGearShape,
  drawPauseIcon,
  drawScoreNumber,
  drawTutorialOverlays,
  drawObstacles,
} from "../core/canvasRenderer";
import {
  BACK_SKINS,
  GEAR_SKINS,
  themeColor,
} from "../core/designTokens";
import { Sounds } from "../core/sounds";
import type { StoreSnapshot } from "../core/storage";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import { GameSimulation } from "../engine/gameSimulation";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";

interface GameScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  store: StoreSnapshot;
  runNonce: number;
  canvasWidth: number;
  canvasHeight: number;
  onTutorialComplete: () => void;
  onGameOver: (finalScore: number) => void;
  onExitToMenu: () => void;
  onTelemetry?: (info: {
    score: number;
    stepHelp: number;
    renderHz: number;
    percent: number;
    paused: boolean;
  }) => void;
}

/**
 * Full-fidelity `GameScreen` (`BaseGameScreen` + `GameScreen` + `PauseScreen`)
 * using sliced `1080p` textures from `data.atlas`, original `.ogg` audio,
 * and Planck.js deterministic `1/60s` Box2D physics.
 */
export const GameScreen: React.FC<GameScreenProps> = ({
  atlas,
  values,
  store,
  runNonce,
  canvasWidth,
  canvasHeight,
  onTutorialComplete,
  onGameOver,
  onExitToMenu,
  onTelemetry,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);

  const storeRef = useRef(store);
  storeRef.current = store;
  const atlasRef = useRef(atlas);
  atlasRef.current = atlas;
  const valuesRef = useRef(values);
  valuesRef.current = values;

  const callbacksRef = useRef({
    onTutorialComplete,
    onGameOver,
    onExitToMenu,
    onTelemetry,
  });
  callbacksRef.current = {
    onTutorialComplete,
    onGameOver,
    onExitToMenu,
    onTelemetry,
  };

  const pausePressedRef = useRef(false);
  const [pauseOverlayOpen, setPauseOverlayOpen] = useState(false);

  // Sync live viewport changes from parent stage ResizeObserver
  useLayoutEffect(() => {
    simRef.current?.resizeViewport(values);
  }, [values]);

  // Create simulation and run fixed-timestep rAF loop
  useEffect(() => {
    const sim = new GameSimulation(valuesRef.current, {
      onJump: () => Sounds.playJump(),
      onBrick: () => Sounds.playBrick(),
      onScore: () => Sounds.playScore(),
      onTutorialComplete: () => callbacksRef.current.onTutorialComplete(),
      onGameOver: (finalScore) => callbacksRef.current.onGameOver(finalScore),
    });
    sim.newGame(storeRef.current.prefs.firstlaunch);
    simRef.current = sim;
    setPauseOverlayOpen(false);

    let rafId = 0;
    let lastTs = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;
    let measuredHz = 60;
    let lastSync = 0;

    const frame = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      fpsAccum += dt;
      fpsFrames += 1;
      if (fpsAccum >= 0.5) {
        measuredHz = Math.round(fpsFrames / fpsAccum);
        fpsAccum = 0;
        fpsFrames = 0;
      }

      const activeSim = simRef.current;
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext("2d");

      if (activeSim && canvas && ctx) {
        const curStore = storeRef.current;
        activeSim.advanceFrame(dt, curStore.prefs.rotate);
        renderGameCanvas(
          ctx,
          canvas.width,
          canvas.height,
          activeSim,
          curStore,
          atlasRef.current,
          pausePressedRef.current
        );

        if (now - lastSync > 100) {
          lastSync = now;
          callbacksRef.current.onTelemetry?.({
            score: activeSim.score,
            stepHelp: activeSim.stepHelp,
            renderHz: measuredHz,
            percent: Math.min(100, activeSim.score * 2 + 60),
            paused: activeSim.pausedByUser,
          });
        }
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    const onVisChange = () => {
      const curSim = simRef.current;
      if (document.hidden && curSim && !curSim.theEnd && curSim.start && !curSim.noTouch) {
        if (curSim.stepHelp >= 0) {
          callbacksRef.current.onExitToMenu();
        } else {
          curSim.pause();
          setPauseOverlayOpen(true);
        }
      }
    };
    document.addEventListener("visibilitychange", onVisChange);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", onVisChange);
    };
  }, [runNonce]);

  const resumePlay = useCallback(() => {
    setPauseOverlayOpen(false);
    simRef.current?.resumeTutorialOrGame();
  }, []);

  const triggerStopAction = useCallback(() => {
    const sim = simRef.current;
    if (!sim || sim.noTouch || sim.theEnd) return;
    if (sim.stepHelp >= 0) {
      // Mid-tutorial pause/back exits cleanly to Menu without clearing `firstlaunch`
      onExitToMenu();
      return;
    }
    sim.pause();
    setPauseOverlayOpen(true);
  }, [onExitToMenu]);

  // Keyboard bindings (Left/A, Right/D, Escape/P)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const sim = simRef.current;
      if (!sim) return;
      if (e.key === "ArrowLeft" || e.key === "a" || e.key === "A") {
        e.preventDefault();
        if (!pauseOverlayOpen && !sim.theEnd) {
          sim.touch(true, storeRef.current.prefs.rotate);
        }
      } else if (e.key === "ArrowRight" || e.key === "d" || e.key === "D") {
        e.preventDefault();
        if (!pauseOverlayOpen && !sim.theEnd) {
          sim.touch(false, storeRef.current.prefs.rotate);
        }
      } else if (e.key === "Escape" || e.key === "p" || e.key === "P") {
        e.preventDefault();
        if (pauseOverlayOpen) {
          Sounds.playButton();
          resumePlay();
        } else {
          triggerStopAction();
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [pauseOverlayOpen, resumePlay, triggerStopAction]);

  const screenToStage = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = containerRef.current;
    const sim = simRef.current;
    if (!el || !sim) return null;
    const rect = el.getBoundingClientRect();
    const relX = (clientX - rect.left) / rect.width;
    const relY = 1 - (clientY - rect.top) / rect.height;
    return {
      x: relX * sim.values.width,
      y: relY * FIXED_HEIGHT,
    };
  };

  const isInsidePauseBtn = (sx: number, sy: number, v: ViewportValues): boolean => {
    return sx >= 0 && sx <= v.btnPause.width && sy >= FIXED_HEIGHT - v.btnPause.height && sy <= FIXED_HEIGHT;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (pauseOverlayOpen) return;
    const sim = simRef.current;
    if (!sim) return;
    const pt = screenToStage(e.clientX, e.clientY);
    if (!pt) return;

    if (isInsidePauseBtn(pt.x, pt.y, sim.values)) {
      pausePressedRef.current = true;
      return;
    }

    sim.touch(pt.x < sim.values.width / 2.0, store.prefs.rotate);
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasPauseDown = pausePressedRef.current;
    pausePressedRef.current = false;
    if (!wasPauseDown) return;

    const sim = simRef.current;
    const pt = screenToStage(e.clientX, e.clientY);
    if (sim && pt && isInsidePauseBtn(pt.x, pt.y, sim.values) && !sim.noTouch) {
      Sounds.playButton();
      triggerStopAction();
    }
  };

  const inv = store.prefs.invertColor;

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden">
      <canvas
        ref={canvasRef}
        width={canvasWidth}
        height={canvasHeight}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pausePressedRef.current = false;
        }}
        className="block h-full w-full cursor-pointer touch-none"
      />

      {/* Exact 1:1 `PauseScreen` overlay (`black_back @ 0.15`, `home` at y=33.14, `play` at y=29.14-BTN_HOME.height) */}
      {pauseOverlayOpen && (
        <div
          className="absolute inset-0 z-20"
          onPointerDown={(e) => e.stopPropagation()}
        >
          <AtlasSprite
            atlas={atlas}
            values={values}
            region="black_back"
            x={0}
            y={0}
            width={values.back.width}
            height={values.back.height}
            invert={inv}
            alpha={0.15}
          />

          <AtlasSprite
            atlas={atlas}
            values={values}
            region="home"
            x={(values.width - values.btnHome.width) / 2.0}
            y={33.14}
            width={values.btnHome.width}
            height={values.btnHome.height}
            invert={inv}
            isButton
            onClick={onExitToMenu}
            title="Home"
          />

          <AtlasSprite
            atlas={atlas}
            values={values}
            region="play"
            x={(values.width - values.btnHome.width) / 2.0}
            y={29.14 - values.btnHome.height}
            width={values.btnHome.width}
            height={values.btnHome.height}
            invert={inv}
            isButton
            onClick={resumePlay}
            title="Play"
          />
        </div>
      )}
    </div>
  );
};

function renderGameCanvas(
  ctx: CanvasRenderingContext2D,
  canvasWidthPx: number,
  canvasHeightPx: number,
  sim: GameSimulation,
  store: StoreSnapshot,
  atlas: SlicedTextureAtlas,
  pausePressed: boolean
): void {
  const values = sim.values;
  const inv = store.prefs.invertColor;
  const t = {
    pxPerUnit: canvasWidthPx / values.width,
    toX: (wx: number) => wx * (canvasWidthPx / values.width),
    toY: (wy: number) => (values.height - wy) * (canvasWidthPx / values.width),
    toCenterY: (wy: number) => (values.height - wy) * (canvasWidthPx / values.width),
  };

  const backSkin = BACK_SKINS[store.settings.brick] ?? BACK_SKINS[0];
  const gearSkin = GEAR_SKINS[store.settings.gear] ?? GEAR_SKINS[0];

  ctx.fillStyle = themeColor(backSkin.color, inv);
  ctx.fillRect(0, 0, canvasWidthPx, canvasHeightPx);

  // Tutorial guides & animated finger cues
  const cues = sim.getFingerCues();
  drawTutorialOverlays(
    ctx,
    t,
    values,
    gearSkin.color,
    gearSkin.key,
    inv,
    sim.helpStaticVisible,
    cues.left,
    cues.right,
    atlas
  );

  // Apply damped `rootSprite` shake offset during brick/quad collision
  ctx.save();
  if (sim.shaking) {
    ctx.translate(sim.rootShakeOffsetX * t.pxPerUnit, -sim.rootShakeOffsetY * t.pxPerUnit);
  }

  drawObstacles(ctx, t, sim.getBricksForRender(), inv);
  drawObstacles(ctx, t, sim.getQuadsForRender(), inv);

  // Player Gear (`gear_*` rotated around center)
  const gearPos = sim.getGearRenderPos();
  if (atlas.hasRegion(gearSkin.key)) {
    drawAtlasSprite(ctx, t, atlas, gearSkin.key, gearPos.x, gearPos.y, values.gear, values.gear, inv, {
      rotationDeg: gearPos.rotationDeg,
    });
  } else {
    drawGearShape(
      ctx,
      t.toX(gearPos.x + values.gear / 2),
      t.toCenterY(gearPos.y + values.gear / 2),
      (values.gear / 2) * t.pxPerUnit,
      gearPos.rotationDeg,
      themeColor(gearSkin.color, inv),
      1.0
    );
  }

  ctx.restore();

  // HUD: Top-left pause button & Top-right score digits
  drawPauseIcon(ctx, t, values, inv, pausePressed ? 0.9 : 1.0, atlas);
  if (store.prefs.scoreOn) {
    drawScoreNumber(ctx, t, values, sim.score, inv, atlas);
  }

  // 0.27s curtain fade overlay
  drawCurtainOverlay(ctx, canvasWidthPx, canvasHeightPx, sim.curtainAlpha);
}
