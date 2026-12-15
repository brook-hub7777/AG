import * as planck from "planck";
import { BRICK_CYCLE_COLORS } from "../core/designTokens";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";

export const FIXED_DT = 1 / 60;

const CAT_GEAR = 1;
const CAT_BRICK = 2;
const CAT_SCORE = 4;
const CAT_WALL = 8;
const CAT_BOTTOM = 16;
const MASK_GEAR = 30; // 2 | 4 | 8 | 16

export interface SimSoundCallbacks {
  onJump?: () => void;
  onBrick?: () => void;
  onScore?: (newScore: number) => void;
  onTutorialComplete?: () => void;
  onGameOver?: (finalScore: number) => void;
}

export interface RectSnapshot {
  x: number;
  y: number;
  width: number;
  height: number;
  colorIndex: number;
  visible: boolean;
}

export interface FingerCue {
  visible: boolean;
  isLeft: boolean;
  elapsedSec: number;
}

class BodySpriteWrapper {
  public readonly body: planck.Body;
  public width: number;
  public height: number;
  public changeY = 0;
  public canHide = false;
  public visible = true;
  public colorIndex = 0;
  public fixture: planck.Fixture | null = null;
  private readonly categoryBits: number;
  private readonly maskBits: number;
  private readonly isSensor: boolean;
  private readonly isCircle: boolean;

  constructor(
    world: planck.World,
    width: number,
    height: number,
    opts: {
      dynamic?: boolean;
      categoryBits: number;
      maskBits: number;
      isSensor?: boolean;
      isCircle?: boolean;
      autoCreateFixture?: boolean;
    }
  ) {
    this.width = width;
    this.height = height;
    this.categoryBits = opts.categoryBits;
    this.maskBits = opts.maskBits;
    this.isSensor = opts.isSensor ?? false;
    this.isCircle = opts.isCircle ?? false;

    this.body = world.createBody({
      type: opts.dynamic ? "dynamic" : "static",
      position: new planck.Vec2(0, 0),
      fixedRotation: Boolean(opts.dynamic),
    });

    if (opts.autoCreateFixture !== false) {
      this.showFixture();
    }
  }

  public showFixture(): void {
    if (this.canHide && this.fixture) return;
    this.canHide = !this.isSensor;
    const shape = this.isCircle
      ? new planck.CircleShape(this.height / 2)
      : new planck.BoxShape(this.width / 2, this.height / 2);

    this.fixture = this.body.createFixture({
      shape,
      density: 1.0,
      friction: 0.2,
      restitution: 0.0,
      isSensor: this.isSensor,
      filterCategoryBits: this.categoryBits,
      filterMaskBits: this.maskBits,
    });
  }

  public hideFixture(): void {
    if (this.canHide && this.fixture) {
      this.body.destroyFixture(this.fixture);
      this.fixture = null;
    }
    this.canHide = false;
  }

  public resizeBox(width: number, x: number): void {
    const active = !!this.fixture;
    this.hideFixture();
    this.width = width;
    this.setPos(x, this.getPosY());
    if (active) this.showFixture();
  }

  public getPosX(): number {
    return this.body.getPosition().x - this.width / 2;
  }

  public getPosY(): number {
    return this.body.getPosition().y - this.height / 2 - this.changeY;
  }

  public setPos(x: number, y: number): void {
    this.body.setTransform(
      new planck.Vec2(this.width / 2 + x, this.height / 2 + y + this.changeY),
      0
    );
  }

  public setChangeY(dy: number): void {
    this.changeY += dy;
    const p = this.body.getPosition();
    this.body.setTransform(new planck.Vec2(p.x, p.y + dy), 0);
  }

  public resetChangeY(): void {
    this.changeY = 0;
  }
}

/** Exact procedural difficulty curve: `min(1.0, (score * 2 + 60) / 100)`. */
export function computePercent(score: number): number {
  const p = (score * 2 + 60) / 100.0;
  return p > 1.0 ? 1.0 : p;
}

/** Exact 5-color obstacle cycle: `((score + 2) % 20) / 4` (floor integer division). */
export function computeBrickColorIndex(score: number): number {
  const safe = Math.max(0, Math.floor(score));
  return Math.floor(((safe + 2) % 20) / 4);
}

/**
 * Headless Box2D (Planck.js) simulation matching `BaseGameScreen` + `GameScreen` physics,
 * camera ascent, 3-row recycling, 11-step interactive tutorial, impact shake, and fade curtain.
 */
export class GameSimulation {
  public values: ViewportValues;
  private readonly callbacks: SimSoundCallbacks;
  private rng: () => number;
  public world: planck.World;

  private gear: BodySpriteWrapper;
  private bottomBrick: BodySpriteWrapper;
  private leftWall: BodySpriteWrapper;
  private rightWall: BodySpriteWrapper;
  private bricks: [BodySpriteWrapper, BodySpriteWrapper][] = [];
  private quads: [BodySpriteWrapper, BodySpriteWrapper][] = [];
  private scores: BodySpriteWrapper[] = [];
  private scoreHit: boolean[] = [false, false, false];

  // Camera & simulation state
  public score = 0;
  public rootY = 0;
  private oldY = 0;
  private newUp = 0;
  public start = false;
  public stop = false;
  public pausedByUser = false;
  public theEnd = false;
  public noTouch = false;
  private jump = false;

  // Gear visual rotation (Scene2D RotateByAction equivalent)
  public gearRotationDeg = 0;
  private rotRemainingDeg = 0;
  private rotRemainingTime = 0;
  private rotDurationTotal = 0;
  private rotSavedAngle = 0;
  private rotSavedDuration = 0;
  private hasSavedRotation = false;

  // Tutorial state (`stepHelp = -1` inactive, `0..10` active steps)
  public stepHelp = -1;
  private helpTouchLeft = false;
  public helpStaticVisible = false;
  private tutorialStepTimer = -1;
  private tutorialNextShowLeft = false;
  private fingerMode: "none" | "both" | "left" | "right" = "none";
  private fingerTimerSec = 0;

  // Collision event flags (processed right after `world.step` so Box2D world isn't mutated mid-step)
  private pendingBrickHit = false;
  private pendingBottomHit = false;

  // Impact shake & snapshot freeze
  public shaking = false;
  public impactFrozen = false;
  private shakeTimer = 0;
  private shakeTotalTime = 0;
  private shakeDropDistance = 0;
  private shakeVx = 0;
  private shakeVy = 0;
  public rootShakeOffsetX = 0;
  public rootShakeOffsetY = 0;
  private shakeStartGearY = 0;
  private shakeGearX = 0;
  private brickSnapshots: RectSnapshot[] = [];
  private quadSnapshots: RectSnapshot[] = [];

  // Fade curtain overlay (`0.27s` fade in/out)
  public curtainAlpha = 1.0;
  private curtainMode: "none" | "fadeIn" | "fadeOutGameOver" = "fadeIn";
  private curtainTimer = 0;

  // Fixed-timestep accumulator for frame-rate independence (60Hz / 120Hz / 144Hz)
  private accumulator = 0;
  public totalPhysicsSteps = 0;

  constructor(values: ViewportValues, callbacks: SimSoundCallbacks = {}, rng = Math.random) {
    this.values = values;
    this.callbacks = callbacks;
    this.rng = rng;

    this.world = new planck.World({
      gravity: new planck.Vec2(0, values.gravity),
      allowSleep: true,
    });

    this.gear = new BodySpriteWrapper(this.world, values.gear, values.gear, {
      dynamic: true,
      categoryBits: CAT_GEAR,
      maskBits: MASK_GEAR,
      isCircle: true,
    });

    this.bottomBrick = new BodySpriteWrapper(this.world, values.width, 1.0, {
      categoryBits: CAT_BOTTOM,
      maskBits: CAT_GEAR,
    });
    this.leftWall = new BodySpriteWrapper(this.world, 1.0, FIXED_HEIGHT, {
      categoryBits: CAT_WALL,
      maskBits: CAT_GEAR,
    });
    this.rightWall = new BodySpriteWrapper(this.world, 1.0, FIXED_HEIGHT, {
      categoryBits: CAT_WALL,
      maskBits: CAT_GEAR,
    });

    for (let i = 0; i < 3; i++) {
      const b0 = new BodySpriteWrapper(this.world, values.brickWidth, values.brickHeight, {
        categoryBits: CAT_BRICK,
        maskBits: CAT_GEAR,
      });
      const b1 = new BodySpriteWrapper(this.world, values.brickWidth, values.brickHeight, {
        categoryBits: CAT_BRICK,
        maskBits: CAT_GEAR,
      });
      this.bricks.push([b0, b1]);

      const q0 = new BodySpriteWrapper(this.world, values.brickQuad, values.brickQuad, {
        categoryBits: CAT_BRICK,
        maskBits: CAT_GEAR,
      });
      const q1 = new BodySpriteWrapper(this.world, values.brickQuad, values.brickQuad, {
        categoryBits: CAT_BRICK,
        maskBits: CAT_GEAR,
      });
      this.quads.push([q0, q1]);

      const sc = new BodySpriteWrapper(this.world, values.brickScoreWidth, values.brickHeight, {
        categoryBits: CAT_SCORE,
        maskBits: CAT_GEAR,
        isSensor: true,
        autoCreateFixture: true,
      });
      sc.colorIndex = 4;
      this.scores.push(sc);
    }

    this.bindContacts();
  }

  private bindContacts(): void {
    this.world.on("begin-contact", (contact) => {
      const fa = contact.getFixtureA();
      const fb = contact.getFixtureB();
      const bodyA = fa.getBody();
      const bodyB = fb.getBody();

      if (bodyA !== this.gear.body && bodyB !== this.gear.body) return;

      const catA = fa.getFilterCategoryBits();
      const catB = fb.getFilterCategoryBits();

      if (this.noTouch) {
        if (this.stepHelp >= 0 && ((catA === CAT_GEAR && catB === CAT_SCORE) || (catA === CAT_SCORE && catB === CAT_GEAR))) {
          this.handleScoreSensorContact(bodyA, bodyB);
        }
        return;
      }

      if ((catA === CAT_GEAR && catB === CAT_BOTTOM) || (catA === CAT_BOTTOM && catB === CAT_GEAR)) {
        this.pendingBottomHit = true;
        return;
      }

      if ((catA === CAT_GEAR && catB === CAT_BRICK) || (catA === CAT_BRICK && catB === CAT_GEAR)) {
        this.pendingBrickHit = true;
        return;
      }

      if ((catA === CAT_GEAR && catB === CAT_WALL) || (catA === CAT_WALL && catB === CAT_GEAR)) {
        this.clearRotation();
        return;
      }

      if ((catA === CAT_GEAR && catB === CAT_SCORE) || (catA === CAT_SCORE && catB === CAT_GEAR)) {
        this.handleScoreSensorContact(bodyA, bodyB);
      }
    });
  }

  private handleScoreSensorContact(bodyA: planck.Body, bodyB: planck.Body): void {
    for (let i = 0; i < 3; i++) {
      if ((bodyA === this.scores[i].body || bodyB === this.scores[i].body) && !this.scoreHit[i]) {
        this.scoreHit[i] = true;
        this.scoreUp();
        return;
      }
    }
  }

  private scoreUp(): void {
    this.score += 1;
    this.callbacks.onScore?.(this.score);
  }

  public resizeViewport(next: ViewportValues): void {
    const previous = this.values;
    this.values = next;
    if (previous.width === next.width || this.impactFrozen) return;

    this.rightWall.setPos(next.width, this.rightWall.getPosY());
    this.bottomBrick.resizeBox(next.width, 0);
    const travel = Math.max(0, next.width - next.gear);
    const fraction = this.gear.getPosX() / Math.max(0.01, previous.width - previous.gear);
    this.gear.setPos(Math.min(1, Math.max(0, fraction)) * travel, this.gear.getPosY());

    // Keep each gap, score sensor and pair of obstacles together.
    this.bricks.forEach(([left, right], i) => {
      const gap = left.getPosX() + previous.brickWidth;
      const newGap = this.stepHelp >= 0
        ? gap + (next.width - previous.width) / 2
        : gap * next.brickWidth / Math.max(0.01, previous.brickWidth);
      left.resizeBox(next.brickWidth, newGap - next.brickWidth);
      right.resizeBox(next.brickWidth, newGap + next.brickScoreWidth);
      for (const body of [this.scores[i], ...this.quads[i]]) {
        body.setPos(body.getPosX() + newGap - gap, body.getPosY());
      }
    });
  }

  public newGame(firstLaunch: boolean): void {
    this.stepHelp = firstLaunch ? 0 : -1;
    this.tutorialStepTimer = -1;
    this.fingerMode = "none";
    this.fingerTimerSec = 0;

    this.start = false;
    this.theEnd = false;
    this.noTouch = false;
    this.pausedByUser = false;
    this.pendingBrickHit = false;
    this.pendingBottomHit = false;
    this.shaking = false;
    this.impactFrozen = false;
    this.rootShakeOffsetX = 0;
    this.rootShakeOffsetY = 0;
    this.brickSnapshots = [];
    this.quadSnapshots = [];

    // Restore fade-in curtain (`BaseScreen.show()` 0.27s alpha 1 -> 0)
    this.curtainAlpha = 1.0;
    this.curtainMode = "fadeIn";
    this.curtainTimer = 0;

    this.play();
    this.score = 0;
    this.oldY = 0;
    this.newUp = 32.14 - this.values.gear; // 29.14
    this.rootY = 0;

    this.clearRotation();
    this.hasSavedRotation = false;
    this.gearRotationDeg = 0;
    this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
    this.gear.body.setAngularVelocity(0);
    this.gear.setPos((this.values.width - this.values.gear) / 2.0, 32.14);

    this.helpStaticVisible = true;
    this.resetChangeY();
    this.changeBricksPosition();
    this.showBricks();

    // First-play quirk from GameScreen.newGame(): quads[0][0] hidden until first recycle
    this.quads[0][0].hideFixture();
    this.quads[0][0].visible = false;

    this.scoreHit = [false, false, false];
    this.accumulator = 0;

    if (this.stepHelp >= 0) {
      this.touch(true);
    }
  }

  public play(): void {
    if (this.stepHelp < 0 && !this.theEnd && !this.shaking) {
      this.stop = false;
      this.pausedByUser = false;
      if (this.hasSavedRotation && this.rotSavedDuration > 0) {
        this.startRotation(this.rotSavedAngle, this.rotSavedDuration);
      }
      this.hasSavedRotation = false;
    }
  }

  public pause(): void {
    if (this.noTouch || this.theEnd) return;
    if (this.stepHelp >= 0) {
      this.fingerMode = "none";
      this.stop = true;
      this.pausedByUser = true;
      return;
    }
    this.stop = true;
    this.pausedByUser = true;
    this.snapshotRotation();
    this.clearRotation();
  }

  public resumeTutorialOrGame(): void {
    if (this.stepHelp >= 0) {
      this.pausedByUser = false;
      if (this.stepHelp === 1) {
        this.animateFinger(true, true);
      } else {
        this.animateFinger(this.tutorialNextShowLeft, !this.tutorialNextShowLeft);
      }
      return;
    }
    this.play();
  }

  private resetChangeY(): void {
    this.bottomBrick.resetChangeY();
    this.leftWall.resetChangeY();
    this.rightWall.resetChangeY();
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        this.bricks[i][j].resetChangeY();
        this.quads[i][j].resetChangeY();
      }
      this.scores[i].resetChangeY();
    }
  }

  private showBricks(): void {
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        this.bricks[i][j].visible = true;
        this.quads[i][j].visible = true;
        this.quads[i][j].showFixture();
      }
    }
    this.gear.visible = true;
  }

  private getRandomBrickX(): number {
    const f = Math.fround;
    const { brickWidth, brickPosMin } = this.values;
    const start = f(-f(brickWidth) + brickPosMin);
    const range = f(f(brickWidth) - 2 * brickPosMin);
    const p = f(computePercent(this.score));
    const base = f(start + f(((1 - p) / 2) * range));
    return f(base + this.rng() * f(range * p));
  }

  private getRandomQuadX(brickX: number): number {
    const f = Math.fround;
    const start = f(brickX + this.values.brickWidth);
    const range = f(this.values.brickScoreWidth - this.values.brickQuad);
    const span = f(range * f(computePercent(this.score)));
    const draw = f(this.rng() * span);
    return draw < span / 2 ? f(start + draw) : f(f(start + draw) + f(range - span));
  }

  private getRandomQuadY(brickY: number, top: boolean): number {
    const f = Math.fround;
    const { brickHeight, brickQuad: q } = this.values;
    const range = 2 * q;
    const p = f(computePercent(this.score));
    const offset = f(((1 - p) / 2) * range);
    // The lower square subtracts the offset, even at low difficulty.
    const base = top
      ? f(f(f(brickHeight + brickY) + q) + offset)
      : f(f(brickY - 4 * q) - offset);
    return f(base + this.rng() * f(range * p));
  }

  private nextRowY(y: number): number {
    // Preserve the two float additions in BaseGameScreen.
    return Math.fround(Math.fround(y + this.values.brickDistance) + this.values.brickHeight);
  }

  private placeBars(i: number, x: number, y: number): void {
    const { brickWidth, brickScoreWidth, brickHeight } = this.values;
    const gapX = x + brickWidth;
    this.bricks[i][0].setPos(x, y);
    this.bricks[i][1].setPos(gapX + brickScoreWidth, y);
    this.scores[i].setPos(gapX, y + brickHeight);
    this.scoreHit[i] = false;
    // Sample once at placement. A score change never recolors active rows.
    const colorIndex = computeBrickColorIndex(this.score);
    for (const part of [...this.bricks[i], ...this.quads[i]]) part.colorIndex = colorIndex;
  }

  private placeSquares(i: number, tutorial: boolean): void {
    const bar = this.bricks[i][0];
    const x = bar.getPosX();
    const y = bar.getPosY();
    const { brickWidth, brickHeight, brickQuad: q } = this.values;
    const gapX = x + brickWidth;
    const [lower, upper] = this.quads[i];
    if (tutorial && i === 1) {
      lower.setPos(gapX + 0.2 * q, this.getRandomQuadY(y, false));
      upper.setPos(gapX + 1.2 * q, y + brickHeight + 3.1 * q);
      return;
    }
    lower.setPos(this.getRandomQuadX(x), this.getRandomQuadY(y, false));
    if (tutorial && i === 0) {
      upper.setPos(gapX + 0.8 * q, y + brickHeight + q);
    } else {
      upper.setPos(this.getRandomQuadX(x), this.getRandomQuadY(y, true));
    }
  }

  private changeBricksPosition(): void {
    const v = this.values;
    this.bottomBrick.setPos((v.width - this.bottomBrick.width) / 2, -1);
    this.leftWall.setPos(-1, (FIXED_HEIGHT - this.leftWall.height) / 2);
    this.rightWall.setPos(v.width, (FIXED_HEIGHT - this.rightWall.height) / 2);

    const tutorial = this.stepHelp >= 0;
    const centerX = -v.brickWidth + v.brickPosMin +
      (v.width - v.brickScoreWidth - 2 * v.brickPosMin) / 2;
    const y0 = Math.fround(v.gear + FIXED_HEIGHT);
    const y1 = this.nextRowY(y0);
    const y2 = tutorial
      ? Math.fround(y1 + 4 * Math.fround(v.brickDistance + v.brickHeight))
      : this.nextRowY(y1);

    // The APK draws all three bar positions before sampling any square.
    this.placeBars(0, tutorial ? centerX : this.getRandomBrickX(), y0);
    this.placeBars(1, tutorial ? centerX - 5 : this.getRandomBrickX(), y1);
    this.placeBars(2, tutorial ? centerX : this.getRandomBrickX(), y2);
    for (let i = 0; i < 3; i++) this.placeSquares(i, tutorial);
  }

  private changePosY(deltaY: number): void {
    this.bottomBrick.setChangeY(deltaY);
    this.leftWall.setChangeY(deltaY);
    this.rightWall.setChangeY(deltaY);
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        this.bricks[i][j].setPos(this.bricks[i][j].getPosX(), this.bricks[i][j].getPosY() - deltaY);
        this.bricks[i][j].setChangeY(deltaY);
        this.quads[i][j].setPos(this.quads[i][j].getPosX(), this.quads[i][j].getPosY() - deltaY);
        this.quads[i][j].setChangeY(deltaY);
      }
      this.scores[i].setPos(this.scores[i].getPosX(), this.scores[i].getPosY() - deltaY);
      this.scores[i].setChangeY(deltaY);
    }
  }

  private fixBricksPosition(): void {
    for (let i = 0; i < 3; i++) {
      if (this.quads[i][1].getPosY() < -this.values.brickQuad) {
        const prev = (i + 2) % 3;
        const x = this.getRandomBrickX();
        const y = this.nextRowY(this.bricks[prev][0].getPosY());
        this.placeBars(i, x, y);
        this.placeSquares(i, false);

        if (i === 0 && !this.quads[0][0].visible) {
          this.quads[0][0].showFixture();
          this.quads[0][0].visible = true;
        }
      }
    }
  }

  private startRotation(angleDeg: number, durationSec: number): void {
    this.rotRemainingDeg = angleDeg;
    this.rotRemainingTime = durationSec;
    this.rotDurationTotal = durationSec;
  }

  private clearRotation(): void {
    this.rotRemainingDeg = 0;
    this.rotRemainingTime = 0;
    this.rotDurationTotal = 0;
  }

  private snapshotRotation(): void {
    if (this.rotRemainingTime > 0 && this.rotDurationTotal > 0) {
      this.rotSavedAngle = this.rotRemainingDeg;
      this.rotSavedDuration = this.rotRemainingTime;
      this.hasSavedRotation = true;
    } else {
      this.hasSavedRotation = false;
    }
  }

  private animateFinger(left: boolean, right: boolean): void {
    this.fingerTimerSec = 0;
    if (left && right) {
      this.fingerMode = "both";
    } else if (left) {
      this.fingerMode = "left";
    } else if (right) {
      this.fingerMode = "right";
    } else {
      this.fingerMode = "none";
    }
  }

  public touch(left: boolean, rotateEnabled = true): void {
    if (this.noTouch || this.pausedByUser) return;

    if (this.stepHelp >= 0) {
      this.showHelp(left, rotateEnabled);
      return;
    }

    if (this.theEnd) {
      return;
    }

    if (!this.start) {
      this.helpStaticVisible = false;
    }
    this.start = true;

    const gx = this.gear.getPosX();
    if ((gx > this.values.leftWall || !left) && (gx < this.values.rightWall || left)) {
      this.callbacks.onJump?.();
      this.clearRotation();
      if (left) {
        if (rotateEnabled) this.startRotation(this.values.rotateAngle, this.values.rotateTime);
        this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
        this.gear.body.applyLinearImpulse(
          new planck.Vec2(-this.values.impulseX, this.values.impulseY),
          this.gear.body.getPosition(),
          true
        );
      } else {
        if (rotateEnabled) this.startRotation(-this.values.rotateAngle, this.values.rotateTime);
        this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
        this.gear.body.applyLinearImpulse(
          new planck.Vec2(this.values.impulseX, this.values.impulseY),
          this.gear.body.getPosition(),
          true
        );
      }
      this.gear.body.setAwake(true);
      this.jump = true;
    }
  }

  private showHelp(left: boolean, rotateEnabled: boolean): void {
    switch (this.stepHelp) {
      case 0:
        this.animateFinger(true, true);
        this.stepHelp++;
        break;
      case 1:
        this.helpTouchLeft = left;
        this.stepHelp++;
        this.triggerTutorialStep(0.5, !this.helpTouchLeft, rotateEnabled);
        break;
      case 2:
        if (this.helpTouchLeft !== left) {
          this.helpTouchLeft = left;
          this.stepHelp++;
          this.triggerTutorialStep(0.5, false, rotateEnabled);
          this.helpTouchLeft = false;
        }
        break;
      case 3:
        if (this.helpTouchLeft === left) {
          this.helpTouchLeft = false;
          this.stepHelp++;
          this.triggerTutorialStep(0.4, true, rotateEnabled);
        }
        break;
      case 4:
        if (this.helpTouchLeft !== left) {
          this.helpTouchLeft = true;
          this.stepHelp++;
          this.triggerTutorialStep(0.5, true, rotateEnabled);
        }
        break;
      case 5:
        if (this.helpTouchLeft === left) {
          this.helpTouchLeft = true;
          this.stepHelp++;
          this.triggerTutorialStep(0.5, false, rotateEnabled);
        }
        break;
      case 6:
      case 8:
      case 10:
        if (this.helpTouchLeft !== left) {
          this.helpTouchLeft = left;
          this.stepHelp++;
          this.triggerTutorialStep(0.5, true, rotateEnabled);
        }
        break;
      case 7:
        if (this.helpTouchLeft !== left) {
          this.helpTouchLeft = left;
          this.stepHelp++;
          this.triggerTutorialStep(0.3, false, rotateEnabled);
        }
        break;
      case 9:
        if (this.helpTouchLeft !== left) {
          this.helpTouchLeft = left;
          this.stepHelp++;
          this.triggerTutorialStep(0.5, false, rotateEnabled);
        }
        break;
    }
  }

  private triggerTutorialStep(durationSec: number, showLeft: boolean, rotateEnabled: boolean): void {
    this.noTouch = true;
    this.fingerMode = "none";
    if (!this.start) {
      this.helpStaticVisible = false;
    }
    this.stop = false;
    if (this.hasSavedRotation && this.rotSavedDuration > 0 && rotateEnabled) {
      this.startRotation(this.rotSavedAngle, this.rotSavedDuration);
    }
    this.hasSavedRotation = false;
    this.start = true;
    this.callbacks.onJump?.();

    this.clearRotation();
    if (this.helpTouchLeft) {
      if (rotateEnabled) this.startRotation(this.values.rotateAngle, this.values.rotateTime);
      this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
      this.gear.body.applyLinearImpulse(
        new planck.Vec2(-this.values.impulseX, this.values.impulseY),
        this.gear.body.getPosition(),
        true
      );
    } else {
      if (rotateEnabled) this.startRotation(-this.values.rotateAngle, this.values.rotateTime);
      this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
      this.gear.body.applyLinearImpulse(
        new planck.Vec2(this.values.impulseX, this.values.impulseY),
        this.gear.body.getPosition(),
        true
      );
    }
    this.gear.body.setAwake(true);
    this.jump = true;
    this.tutorialStepTimer = durationSec;
    this.tutorialNextShowLeft = showLeft;
  }

  private beginShake(): void {
    this.noTouch = true;
    this.shaking = true;
    this.impactFrozen = true;
    this.shakeTimer = 0;

    // Freeze visual snapshots at impact moment (`showBricksSprite`)
    this.brickSnapshots = [];
    this.quadSnapshots = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const b = this.bricks[i][j];
        this.brickSnapshots.push({
          x: b.getPosX(),
          y: b.getPosY(),
          width: b.width,
          height: b.height,
          colorIndex: b.colorIndex,
          visible: true,
        });
        const q = this.quads[i][j];
        this.quadSnapshots.push({
          x: q.getPosX(),
          y: q.getPosY(),
          width: q.width,
          height: q.height,
          colorIndex: q.colorIndex,
          visible: q.visible,
        });
      }
    }

    const v = this.gear.body.getLinearVelocity();
    this.shakeVx = v.x / 30.0;
    this.shakeVy = v.y / 30.0;

    const screenY = this.gear.getPosY() + this.rootY;
    const dropDist = screenY + this.values.gear * 1.2;
    let time = (1.6 * dropDist) / 60.0;
    if (time > 0.5) time = 0.5;
    if (time < 0.09) time = 0.09;

    this.shakeDropDistance = dropDist;
    this.shakeTotalTime = time;
    this.shakeStartGearY = screenY;
    this.shakeGearX = this.gear.getPosX();

    this.clearRotation();
    this.gear.body.setLinearVelocity(new planck.Vec2(0, 0));
  }

  private triggerGameOver(): void {
    if (this.theEnd) return;
    this.start = false;
    this.theEnd = true;
    this.noTouch = true;
    this.shaking = false;
    this.clearRotation();
    this.curtainAlpha = 0;
    this.curtainMode = "fadeOutGameOver";
    this.curtainTimer = 0;
  }

  /**
   * Advances simulation using a deterministic fixed-timestep accumulator (`FIXED_DT = 1/60s`).
   * Identical physics trajectory at 60Hz, 120Hz, 144Hz, or any refresh rate.
   */
  public advanceFrame(rawDeltaSec: number, rotateEnabled = true): void {
    const clamped = Math.min(Math.max(rawDeltaSec, 0), 0.05);
    this.accumulator += clamped;

    while (this.accumulator >= FIXED_DT) {
      this.stepFixed(FIXED_DT, rotateEnabled);
      this.accumulator -= FIXED_DT;
    }
  }

  /** Steps an exact discrete tick `dt` (typically `1/60s`). Exposed for deterministic unit tests. */
  public stepFixed(dt: number, rotateEnabled = true): void {
    // Curtain fade-in / fade-out
    if (this.curtainMode === "fadeIn") {
      this.curtainTimer += dt;
      const p = Math.min(1, this.curtainTimer / this.values.alphaTime);
      this.curtainAlpha = 1 - p;
      if (p >= 1) this.curtainMode = "none";
    } else if (this.curtainMode === "fadeOutGameOver") {
      this.curtainTimer += dt;
      const p = Math.min(1, this.curtainTimer / this.values.alphaTime);
      this.curtainAlpha = p;
      if (p >= 1) {
        this.curtainMode = "none";
        this.callbacks.onGameOver?.(this.score);
      }
    }

    // Finger cue timer
    if (this.fingerMode !== "none" && !this.pausedByUser) {
      this.fingerTimerSec += dt;
    }

    // Visual gear rotation interpolation
    if (!this.stop && this.rotRemainingTime > 0 && rotateEnabled) {
      const slice = Math.min(dt, this.rotRemainingTime);
      const frac = slice / this.rotRemainingTime;
      const deltaDeg = this.rotRemainingDeg * frac;
      this.gearRotationDeg += deltaDeg;
      this.rotRemainingDeg -= deltaDeg;
      this.rotRemainingTime -= slice;
    }

    // Impact shake animation
    if (this.shaking) {
      this.shakeTimer += dt;
      const t = this.shakeTimer;
      if (t < 0.01) {
        this.rootShakeOffsetX = 0;
        this.rootShakeOffsetY = 0;
      } else if (t < 0.03) {
        const p = (t - 0.01) / 0.02;
        this.rootShakeOffsetX = this.shakeVx * p;
        this.rootShakeOffsetY = this.shakeVy * p;
      } else if (t < 0.05) {
        const p = (t - 0.03) / 0.02;
        this.rootShakeOffsetX = this.shakeVx * (1 - p);
        this.rootShakeOffsetY = this.shakeVy * (1 - p);
      } else if (t < 0.07) {
        const p = (t - 0.05) / 0.02;
        this.rootShakeOffsetX = (this.shakeVx / 2) * p;
        this.rootShakeOffsetY = (this.shakeVy / 2) * p;
      } else if (t < 0.09) {
        const p = (t - 0.07) / 0.02;
        this.rootShakeOffsetX = (this.shakeVx / 2) * (1 - p);
        this.rootShakeOffsetY = (this.shakeVy / 2) * (1 - p);
      } else {
        this.rootShakeOffsetX = 0;
        this.rootShakeOffsetY = 0;
      }

      if (t >= 0.09 + this.shakeTotalTime) {
        this.triggerGameOver();
      }
      return;
    }

    // Active physics simulation, wall-slide clamp, and camera follow
    if (!this.stop && this.start && !this.theEnd) {
      // Wall slide velocity clamp (`GameScreen.render`: `!jump && (posX <= LEFTWALL || posX >= RIGHTWALL)`)
      const gx = this.gear.getPosX();
      if (!this.jump && (gx <= this.values.leftWall || gx >= this.values.rightWall)) {
        this.gear.body.setLinearVelocity(new planck.Vec2(0, this.values.velocityDown));
        this.gear.body.setAwake(true);
      }
      this.jump = false;

      // Virtual camera ascent follow & obstacle recycling
      const gy = this.gear.getPosY();
      if (gy > this.newUp) {
        let deltaY = 0;
        if (this.oldY === 0) {
          deltaY = gy - this.newUp;
        } else if (gy > this.oldY) {
          deltaY = gy - this.oldY;
        }
        this.oldY = gy;
        this.newUp += deltaY;
        this.rootY -= deltaY;
        this.changePosY(deltaY);
        this.fixBricksPosition();
      }

      // Box2D physics step
      this.world.step(dt, 6, 2);
      this.totalPhysicsSteps += 1;

      if (this.pendingBottomHit) {
        this.pendingBottomHit = false;
        this.triggerGameOver();
      } else if (this.pendingBrickHit) {
        this.pendingBrickHit = false;
        this.callbacks.onBrick?.();
        this.beginShake();
      }
    }

    // Scripted tutorial window completion (`GameScreen.step`)
    if (this.tutorialStepTimer >= 0 && !this.pausedByUser) {
      this.tutorialStepTimer -= dt;
      if (this.tutorialStepTimer <= 0) {
        this.tutorialStepTimer = -1;
        if (this.stepHelp > 10) {
          this.stepHelp = -1;
          this.hasSavedRotation = false;
          this.clearRotation();
          this.fingerMode = "none";
          this.callbacks.onTutorialComplete?.();
          this.newGame(false);
        } else {
          this.noTouch = false;
          this.stop = true;
          this.snapshotRotation();
          this.clearRotation();
          this.animateFinger(this.tutorialNextShowLeft, !this.tutorialNextShowLeft);
        }
      }
    }
  }

  public getGearPhysicsState(): { x: number; y: number; vx: number; vy: number } {
    const v = this.gear.body.getLinearVelocity();
    return {
      x: this.gear.getPosX(),
      y: this.gear.getPosY(),
      vx: v.x,
      vy: v.y,
    };
  }

  public getGearRenderPos(): { x: number; y: number; rotationDeg: number } {
    if (this.impactFrozen) {
      const dropElapsed = Math.max(0, this.shakeTimer - 0.09);
      const frac = this.shakeTotalTime > 0 ? Math.min(1, dropElapsed / this.shakeTotalTime) : 1;
      return {
        x: this.shakeGearX,
        y: this.shakeStartGearY - this.shakeDropDistance * frac,
        rotationDeg: this.gearRotationDeg,
      };
    }
    return {
      x: this.gear.getPosX(),
      y: this.gear.getPosY() + this.rootY,
      rotationDeg: this.gearRotationDeg,
    };
  }

  public getBricksForRender(): RectSnapshot[] {
    if (this.impactFrozen) return this.brickSnapshots;
    const list: RectSnapshot[] = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const b = this.bricks[i][j];
        list.push({
          x: b.getPosX(),
          y: b.getPosY(),
          width: b.width,
          height: b.height,
          colorIndex: b.colorIndex,
          visible: b.visible,
        });
      }
    }
    return list;
  }

  public getQuadsForRender(): RectSnapshot[] {
    if (this.impactFrozen) return this.quadSnapshots;
    const list: RectSnapshot[] = [];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < 2; j++) {
        const q = this.quads[i][j];
        list.push({
          x: q.getPosX(),
          y: q.getPosY(),
          width: q.width,
          height: q.height,
          colorIndex: q.colorIndex,
          visible: q.visible,
        });
      }
    }
    return list;
  }

  public getFingerCues(): { left: { visible: boolean; isLeft: boolean; progress: number; showTapRipple: boolean }; right: { visible: boolean; isLeft: boolean; progress: number; showTapRipple: boolean } } {
    const emptyL = { visible: false, isLeft: true, progress: 0, showTapRipple: false };
    const emptyR = { visible: false, isLeft: false, progress: 0, showTapRipple: false };
    if (this.fingerMode === "none" || this.pausedByUser) {
      return { left: emptyL, right: emptyR };
    }

    if (this.fingerMode === "both") {
      // Alternates Left [0..1.15s] then Right [1.15..2.30s] in a 2.30s cycle
      const cycle = this.fingerTimerSec % 2.3;
      if (cycle < 1.15) {
        return {
          left: {
            visible: true,
            isLeft: true,
            progress: Math.min(1, cycle / 0.5),
            showTapRipple: cycle >= 0.55,
          },
          right: emptyR,
        };
      }
      const rc = cycle - 1.15;
      return {
        left: emptyL,
        right: {
          visible: true,
          isLeft: false,
          progress: Math.min(1, rc / 0.5),
          showTapRipple: rc >= 0.55,
        },
      };
    }

    // Single side loops every 1.15s (`0.5s slide + 0.05s wait + 0.6s tap`)
    const phase = this.fingerTimerSec % 1.15;
    if (this.fingerMode === "left") {
      return {
        left: {
          visible: true,
          isLeft: true,
          progress: Math.min(1, phase / 0.5),
          showTapRipple: phase >= 0.55,
        },
        right: emptyR,
      };
    }
    return {
      left: emptyL,
      right: {
        visible: true,
        isLeft: false,
        progress: Math.min(1, phase / 0.5),
        showTapRipple: phase >= 0.55,
      },
    };
  }

  public getBrickColorHex(colorIndex: number): string {
    return BRICK_CYCLE_COLORS[colorIndex % BRICK_CYCLE_COLORS.length];
  }
}
