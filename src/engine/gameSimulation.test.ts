import { describe, expect, it, vi } from "vitest";
import { invertHex } from "../core/designTokens";
import { computeViewportValues, menuHeight } from "../core/values";
import {
  computeBrickColorIndex,
  computePercent,
  GameSimulation,
} from "./gameSimulation";

describe("Viewport & Design Tokens fidelity", () => {
  it.each([[320, 720], [390, 844], [412, 915], [360, 600], [768, 1024]])(
    "fits menu controls without changing gameplay at %i x %i",
    (w, h) => {
      const fitted = menuHeight(w, h);
      const ui = computeViewportValues(w, fitted);
      expect(fitted).toBeLessThanOrEqual(h);
      const widest = Math.max(ui.btnHome.width * 2 + 3, ui.shopTable.width,
        ui.btnBigPlay.width, ui.btnBelowTable2.width * 2 + ui.btnLeaderboard.width + 3);
      expect((ui.width - widest) / 2).toBeGreaterThanOrEqual(1.49);
      if (w / h >= 0.6) expect(fitted).toBe(h);
      expect(computeViewportValues(w, h).width).toBeCloseTo(w / h * 64.28);
    }
  );

  it("computes normalized Values identically across portrait phone and tablet aspect ratios", () => {
    const ref35 = computeViewportValues(360, 600);
    expect(ref35.height).toBeCloseTo(64.28, 4);
    expect(ref35.width).toBeCloseTo(38.568, 3);
    expect(ref35.brickPosMin).toBeCloseTo(4.7172, 4);
    expect(ref35.brickDistance).toBeCloseTo(35.9999, 4);
    expect(ref35.shopItemPositionX).toBeCloseTo(0.751, 3);
    expect(ref35.shopItemPositionY).toBeCloseTo(25.814, 3);

    const tablet34 = computeViewportValues(768, 1024);
    expect(tablet34.width).toBeCloseTo(48.21, 2);
    expect(tablet34.rightWall).toBeCloseTo(48.21 - 3.01, 2);
  });

  it("resizes a live world without restarting the run or separating brick pairs", () => {
    const sim = new GameSimulation(computeViewportValues(360, 600));
    sim.newGame(true);
    const before = sim.getGearPhysicsState();
    for (const [w, h] of [[390, 844], [900, 1200], [360, 600]]) {
      const next = computeViewportValues(w, h);
      sim.resizeViewport(next);
      const gear = sim.getGearPhysicsState();
      expect(gear.x).toBeCloseTo((next.width - next.gear) / 2);
      expect(gear.y).toBe(before.y);
      const [left, right] = sim.getBricksForRender();
      expect(left.width).toBeCloseTo(next.brickWidth);
      expect(right.x - left.x - left.width).toBeCloseTo(next.brickScoreWidth);
    }
  });

  it("replicates exact GLSL `1.0 - texColor.rgb` color inversion", () => {
    expect(invertHex("#FFFFFF")).toBe("#000000");
    expect(invertHex("#000000")).toBe("#FFFFFF");
    expect(invertHex("#93CB65")).toBe("#6C349A");
    expect(invertHex(invertHex("#6FA6FF"))).toBe("#6FA6FF");
  });

  it("matches procedural difficulty percentage and 5-color brick cycling", () => {
    expect(computePercent(0)).toBeCloseTo(0.6, 5);
    expect(computePercent(10)).toBeCloseTo(0.8, 5);
    expect(computePercent(20)).toBeCloseTo(1.0, 5);
    expect(computePercent(45)).toBeCloseTo(1.0, 5);

    expect(computeBrickColorIndex(0)).toBe(0);
    expect(computeBrickColorIndex(1)).toBe(0);
    expect(computeBrickColorIndex(2)).toBe(1);
    expect(computeBrickColorIndex(6)).toBe(2);
    expect(computeBrickColorIndex(10)).toBe(3);
    expect(computeBrickColorIndex(14)).toBe(4);
    expect(computeBrickColorIndex(18)).toBe(0);
  });
});

describe("Planck.js Box2D Physics & Determinism", () => {
  const fixedRng = () => 0.5;

  function runFixedDurationTrace(frameDt: number): {
    x: number;
    y: number;
    rootY: number;
    rot: number;
    steps: number;
  } {
    const sim = new GameSimulation(computeViewportValues(360, 600), {}, fixedRng);
    sim.newGame(false);

    // Jump right at t=0, jump left at t=0.4s, jump right at t=0.8s over 1.2s total
    let t = 0;
    let jumped1 = false;
    let jumped2 = false;
    let jumped3 = false;

    while (t < 1.2 - 1e-6) {
      if (!jumped1) {
        sim.touch(false, true);
        jumped1 = true;
      }
      if (!jumped2 && t >= 0.4 - 1e-6) {
        sim.touch(true, true);
        jumped2 = true;
      }
      if (!jumped3 && t >= 0.8 - 1e-6) {
        sim.touch(false, true);
        jumped3 = true;
      }
      sim.advanceFrame(frameDt, true);
      t += frameDt;
    }

    const gear = sim.getGearRenderPos();
    return {
      x: gear.x,
      y: gear.y,
      rootY: sim.rootY,
      rot: gear.rotationDeg,
      steps: sim.totalPhysicsSteps,
    };
  }

  it("produces identical gear trajectories across 60Hz, 120Hz, and 144Hz frame rates", () => {
    const r60 = runFixedDurationTrace(1 / 60);
    const r120 = runFixedDurationTrace(1 / 120);
    const r144 = runFixedDurationTrace(1 / 144);

    expect(r120.steps).toBe(r60.steps);
    expect(r144.steps).toBe(r60.steps);

    expect(r120.x).toBeCloseTo(r60.x, 4);
    expect(r120.y).toBeCloseTo(r60.y, 4);
    expect(r120.rootY).toBeCloseTo(r60.rootY, 4);
    expect(r120.rot).toBeCloseTo(r60.rot, 4);

    expect(r144.x).toBeCloseTo(r60.x, 2);
    expect(r144.y).toBeCloseTo(r60.y, 2);
  });

  it("clamps vertical velocity to -16.0 along left/right walls when not jumping", () => {
    const sim = new GameSimulation(computeViewportValues(360, 600), {}, fixedRng);
    sim.newGame(false);
    // Space left hops ~0.83s apart so the gear reaches leftWall cleanly below bricks[0]
    for (let k = 0; k < 3; k++) {
      sim.touch(true, true);
      for (let f = 0; f < 50; f++) {
        sim.stepFixed(1 / 60, true);
        if (sim.getGearPhysicsState().x <= sim.values.leftWall) break;
      }
    }

    expect(sim.theEnd).toBe(false);
    expect(sim.shaking).toBe(false);
    expect(sim.getGearPhysicsState().x).toBeLessThanOrEqual(sim.values.leftWall);

    // Wait a few ticks while pinned at leftWall (pre-step clamped to -16.0, post-step -16.0 + gravity * dt = -18.5)
    for (let f = 0; f < 10; f++) sim.stepFixed(1 / 60, true);
    expect(sim.getGearPhysicsState().vy).toBeCloseTo(
      sim.values.velocityDown + sim.values.gravity * (1 / 60),
      4
    );

    const posBefore = sim.getGearRenderPos().y;
    for (let f = 0; f < 30; f++) sim.stepFixed(1 / 60, true); // 0.5 seconds => 30 * (18.5 / 60) = 9.25 units
    const posAfter = sim.getGearRenderPos().y;
    expect(posBefore - posAfter).toBeCloseTo(9.25, 2);
  });

  it("tracks upward camera follow, scores through gaps, and freezes impact drop on game over", () => {
    const onScore = vi.fn();
    const onBrick = vi.fn();
    const onGameOver = vi.fn();
    const sim = new GameSimulation(
      computeViewportValues(360, 600),
      { onScore, onBrick, onGameOver },
      fixedRng
    );
    sim.newGame(false);

    // Steer gently through row 0 gap while staying right of quad[0][1]
    const bricks = sim.getBricksForRender();
    const gapRightEdge = bricks[0].x + sim.values.brickWidth + sim.values.brickScoreWidth;
    const safeTargetX = gapRightEdge - sim.values.gear - 1.2;

    for (let f = 0; f < 150 && sim.score === 0 && !sim.impactFrozen; f++) {
      if (f % 15 === 0) {
        const gx = sim.getGearPhysicsState().x;
        sim.touch(gx > safeTargetX, true);
      }
      sim.stepFixed(1 / 60, true);
    }

    expect(sim.score).toBeGreaterThanOrEqual(1);
    expect(onScore).toHaveBeenCalledWith(1);
    expect(sim.rootY).toBeLessThan(0);

    // Now steer left repeatedly into a hazard brick/quad until impact shake begins
    for (let f = 0; f < 240 && !sim.impactFrozen; f++) {
      if (f % 12 === 0) sim.touch(true, true);
      sim.stepFixed(1 / 60, true);
    }
    expect(onBrick).toHaveBeenCalledTimes(1);
    expect(sim.impactFrozen).toBe(true);
    expect(sim.shaking).toBe(true);

    // Step through impact shake + drop + 0.27s game-over curtain; verify dropped gear stays frozen at bottom
    for (let f = 0; f < 120 && !onGameOver.mock.calls.length; f++) {
      sim.stepFixed(1 / 60, true);
    }
    expect(sim.theEnd).toBe(true);
    expect(sim.shaking).toBe(false);
    expect(sim.impactFrozen).toBe(true);
    expect(sim.getGearRenderPos().y).toBeLessThanOrEqual(-sim.values.gear);
    expect(onGameOver).toHaveBeenCalledTimes(1);
  });

  it("executes the full 11-step interactive tutorial sequence and transitions cleanly", () => {
    const onTutorialComplete = vi.fn();
    const sim = new GameSimulation(
      computeViewportValues(360, 600),
      { onTutorialComplete },
      fixedRng
    );
    sim.newGame(true);

    expect(sim.stepHelp).toBe(1);
    expect(sim.helpStaticVisible).toBe(true);

    // Step 1: tap left
    sim.touch(true, true);
    expect(sim.stepHelp).toBe(2);
    for (let i = 0; i < 31; i++) sim.stepFixed(1 / 60, true);
    expect(sim.stop).toBe(true);

    // Step 2: opposite tap (right = false) -> note case 2 sets helpTouchLeft=false
    sim.touch(false, true);
    expect(sim.stepHelp).toBe(3);
    for (let i = 0; i < 31; i++) sim.stepFixed(1 / 60, true);

    // Step 3: same side (false) required, wrong side ignored
    sim.touch(true, true);
    expect(sim.stepHelp).toBe(3);
    sim.touch(false, true);
    expect(sim.stepHelp).toBe(4);
    for (let i = 0; i < 25; i++) sim.stepFixed(1 / 60, true);

    // Step 4: opposite side (true)
    sim.touch(true, true);
    expect(sim.stepHelp).toBe(5);
    for (let i = 0; i < 31; i++) sim.stepFixed(1 / 60, true);

    // Step 5: same side (true)
    sim.touch(true, true);
    expect(sim.stepHelp).toBe(6);
    for (let i = 0; i < 31; i++) sim.stepFixed(1 / 60, true);

    // Steps 6..10 alternating taps (false, true, false, true, false)
    const sequence = [false, true, false, true, false];
    for (let idx = 0; idx < sequence.length; idx++) {
      sim.touch(sequence[idx], true);
      expect(sim.stepHelp).toBe(7 + idx);
      for (let i = 0; i < 32; i++) sim.stepFixed(1 / 60, true);
    }

    expect(onTutorialComplete).toHaveBeenCalledTimes(1);
    expect(sim.stepHelp).toBe(-1);
    expect(sim.start).toBe(false);
    expect(sim.score).toBe(0);
  });
});

describe("APK obstacle layout", () => {
  function checkRows(sim: GameSimulation) {
    const bars = sim.getBricksForRender();
    const squares = sim.getQuadsForRender();
    for (let i = 0; i < 6; i += 2) {
      const left = bars[i], right = bars[i + 1];
      expect(left.width).toBeCloseTo(sim.values.width - 13, 5);
      expect(right.width).toBe(left.width);
      expect(right.y).toBeCloseTo(left.y, 5);
      expect(right.x - left.x - left.width).toBeCloseTo(13, 5);
    }
    for (const q of squares) {
      expect(q.width).toBeCloseTo(2.62, 5);
      expect(q.height).toBe(q.width);
      for (const b of bars) {
        expect(q.y + q.height <= b.y || q.y >= b.y + b.height).toBe(true);
      }
    }
  }

  it.each([[360, 800], [360, 600], [768, 1024], [1280, 720]])(
    "keeps world spacing and separates all squares at %i x %i",
    (w, h) => {
      for (const u of [0, 0.49999, 0.5, 0.999999]) {
        const sim = new GameSimulation(computeViewportValues(w, h), {}, () => u);
        sim.newGame(false);
        const bars = sim.getBricksForRender();
        expect(bars[0].y).toBeCloseTo(67.28, 4);
        expect(bars[2].y).toBeCloseTo(107.2109, 4);
        expect(bars[4].y).toBeCloseTo(147.1418, 4);
        expect(sim.getQuadsForRender()[0].visible).toBe(false);
        checkRows(sim);
      }
    }
  );

  it("keeps the tutorial's five-unit shift and four-interval final jump on resize", () => {
    const sim = new GameSimulation(computeViewportValues(360, 600), {}, () => 0.25);
    sim.newGame(true);
    for (const v of [sim.values, computeViewportValues(390, 844)]) {
      sim.resizeViewport(v);
      const [a, , b, , c] = sim.getBricksForRender();
      const [, top, lower, upper] = sim.getQuadsForRender();
      expect(a.x).toBeCloseTo(-v.brickWidth / 2);
      expect(b.x).toBeCloseTo(a.x - 5);
      expect(c.x).toBeCloseTo(a.x);
      expect(b.y - a.y).toBeCloseTo(39.9309, 4);
      expect(c.y - b.y).toBeCloseTo(159.7236, 4);
      expect(top.x - a.x - a.width).toBeCloseTo(0.8 * 2.62, 4);
      expect(top.y - a.y - a.height).toBeCloseTo(2.62, 4);
      expect(lower.x - b.x - b.width).toBeCloseTo(0.2 * 2.62, 4);
      expect(upper.x - b.x - b.width).toBeCloseTo(1.2 * 2.62, 4);
      expect(upper.y - b.y - b.height).toBeCloseTo(3.1 * 2.62, 4);
      checkRows(sim);
    }
  });

  it("keeps spawned geometry stable across camera frames as difficulty increases", () => {
    const sim = new GameSimulation(computeViewportValues(390, 844), {}, () => 0.25);
    sim.newGame(false);
    const before = sim.getQuadsForRender();
    sim.touch(false, true);
    for (let frame = 0; frame < 24; frame++) {
      sim.score = frame;
      sim.advanceFrame(1 / 60, true);
      const bars = sim.getBricksForRender();
      const squares = sim.getQuadsForRender();
      expect(bars[2].y - bars[0].y).toBeCloseTo(39.9309, 4);
      expect(squares[1].x).toBe(before[1].x);
      expect(squares[1].y - before[1].y).toBeCloseTo(sim.rootY, 5);
      checkRows(sim);
    }
    expect(sim.rootY).toBeLessThan(0);
  });

  it.each([0, 0.25, 0.5, 0.999999])("applies score variance only at recycle, draw %f", (u) => {
    const v = computeViewportValues(390, 844);
    const sim = new GameSimulation(v, {}, () => u);
    sim.newGame(false);
    // Drive only the camera to isolate placement from player collisions.
    for (const [i, score] of [0, 10, 20, 35].entries()) {
      sim.score = score;
      const row = 2 * (i % 3);
      const old = sim.getQuadsForRender()[row + 1];
      sim["changePosY"](old.y + v.brickQuad - 0.01);
      sim["fixBricksPosition"]();
      expect(sim.getQuadsForRender()[row + 1].y).toBeCloseTo(-2.61, 4);
      sim["changePosY"](0.02);
      sim["fixBricksPosition"]();
      const bars = sim.getBricksForRender();
      const bar = bars[row], prev = bars[(row + 4) % 6];
      const quads = sim.getQuadsForRender();
      const p = [0.6, 0.8, 1, 1][i];
      const gap = bar.x + bar.width;
      expect(bar.y - prev.y).toBeCloseTo(39.9309, 4);
      expect(gap).toBeCloseTo(4.7172 + (v.width - 13 - 9.4344) * ((1 - p) / 2 + u * p), 4);
      const dx = (13 - 2.62) * (u * p + (u < 0.5 ? 0 : 1 - p));
      for (const q of [quads[row], quads[row + 1]]) {
        expect(q.visible).toBe(true);
        expect(q.x - gap).toBeCloseTo(dx, 4);
      }
      expect(quads[row].y - bar.y).toBeCloseTo(2.62 * (-4 - (1 - p) + 2 * u * p), 4);
      expect(quads[row + 1].y - bar.y - bar.height).toBeCloseTo(2.62 * (2 - p + 2 * u * p), 4);
      checkRows(sim);
    }
  });
});
