import { describe, expect, it } from "vitest";
import { createCanvasTransform, drawObstacles } from "./canvasRenderer";
import { BACK_SKINS, BRICK_CYCLE_COLORS, GEAR_SKINS, themeColor, themeRgba } from "./designTokens";
import { defaultPrefs, defaultSettings } from "./storage";
import { computeViewportValues } from "./values";
import { computeBrickColorIndex, GameSimulation } from "../engine/gameSimulation";

describe("Game colors", () => {
  it("starts light and inverts RGB only", () => {
    const settings = defaultSettings();
    const background = BACK_SKINS[settings.brick].color;
    const gear = GEAR_SKINS[settings.gear].color;
    expect(defaultPrefs().invertColor).toBe(false);
    expect([background, gear]).toEqual(["#F8F8F8", "#1A1A1A"]);
    expect([themeColor(background, true), themeColor(gear, true)]).toEqual(["#070707", "#E5E5E5"]);
    expect(themeRgba(111, 166, 255, 0.4, true)).toBe("rgba(144, 89, 0, 0.4)");
  });

  it("repeats the five opaque colors every 20 points", () => {
    expect(BRICK_CYCLE_COLORS).toEqual(["#6FA6FF", "#AA5EB9", "#FF5D3F", "#CEC100", "#31CC7C"]);
    const cycle = "00111122223333444400";
    for (let score = 0; score < 60; score++) {
      expect(computeBrickColorIndex(score)).toBe(Number(cycle[score % 20]));
    }
  });

  it("renders each row in its spawn color through score changes and recycling", () => {
    const v = computeViewportValues(390, 844);
    const sim = new GameSimulation(v, {}, () => 0.5);
    sim.newGame(false);
    const t = createCanvasTransform(390, v.width, v.height);
    const paints: string[] = [];
    const fake = { fillStyle: "", fillRect() { paints.push(this.fillStyle); } };
    const ctx = fake as unknown as CanvasRenderingContext2D;
    const expected = [0, 0, 0];
    for (const [i, score] of [2, 6, 10, 14, 18, 22].entries()) {
      sim.score = score;
      sim.advanceFrame(1 / 60, true);
      expect(sim.getBricksForRender().map(b => b.colorIndex)).toEqual(expected.flatMap(n => [n,n]));
      const row = i % 3;
      sim["changePosY"](sim.getQuadsForRender()[row * 2 + 1].y + v.brickQuad + 0.1);
      sim["fixBricksPosition"]();
      expected[row] = (i + 1) % 5;
      for (const parts of [sim.getBricksForRender(), sim.getQuadsForRender()]) {
        for (const invert of [false, true, false]) {
          paints.length = 0;
          drawObstacles(ctx, t, parts, invert);
          expect(paints).toEqual(expected.flatMap(n => Array(2).fill(themeColor(BRICK_CYCLE_COLORS[n], invert))));
        }
      }
    }
  });
});
