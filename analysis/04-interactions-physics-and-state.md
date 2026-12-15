# Interaction, Physics & State-Behavior Specification (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA JADX decompilation of `BaseGameScreen` (`ev_b9ae03bf...`–`ev_8e21e169...`), `GameScreen` (`ev_8995815b...`–`ev_1503e2fd...`), `PauseScreen`, `MenuScreen`, `ScoresScreen`, `BonusScreen`, `ShopScreen`, `BaseShopScreen`, `DialogScreen`, `TouchGameListener`, `ButtonListener`, `ScreenshotFactory`, `BodySprite`/`BoxBodySprite`/`CircleBodySprite`, `Preference`, and `Sounds`.

---

## 1. Core Gameplay Mechanics & Box2D Physics

The gameplay world runs inside libGDX's `com.badlogic.gdx.physics.box2d.World` with gravity **`(0.0f, -150.0f)`** (`allowSleep = true`), stepped every frame while `!stop && start` using **`world.step(Gdx.graphics.getDeltaTime(), 6, 2)`** [`ev_0fa32aa4...`]. *(Note: variable delta timestep, not fixed-timestep accumulator.)*

### 1.1 Physics Entities & Collision Bitmasks

| Entity | Shape / BodyType | `categoryBits` | `maskBits` | Sensor | Collision Effect (`BaseGameScreen.beginContact` [`ev_fc83f20f...`]) |
| --- | --- | ---: | ---: | :---: | --- |
| `gear` | `CircleShape` (`r = 1.5`), `DynamicBody` (`density=1.0`) | `1` | `30` (`2\|4\|8\|16`) | No | Player avatar |
| `bricks[0..2][0..1]` | `PolygonShape` box (`(WIDTH - 13) x 3.931`), `StaticBody` | `2` | `1` | No | `Sounds.playBrick()` + `shake()` -> Game Over |
| `quads[0..2][0..1]` | `PolygonShape` box (`2.62 x 2.62`), `StaticBody` | `2` | `1` | No | Same as `bricks` (`Sounds.playBrick()` + `shake()`) |
| `scores[0..2]` | `PolygonShape` box (`13.0 x 3.931`), `StaticBody` | `4` | `1` | **Yes** | Once per recycle (`body.getUserData() != true`), marks hit & calls `scoreUp()` |
| `leftWall` / `rightWall` | `PolygonShape` box (`1.0 x 64.28`), `StaticBody` at `x=-1` / `x=WIDTH` | `8` | `1` | No | Clears active rotation actions (`gear.clearActions()`) |
| `bottomBrick` | `PolygonShape` box (`WIDTH x 1.0`), `StaticBody` at `y=-1` | `16` | `1` | No | Immediate `gameover()` (no `shake()`) |

### 1.2 Tap Input, Jump Impulse & Rotation

* **Split-screen Tap (`TouchGameListener`):** [`ev_5ff3f269...`] Left half (`stageX < Values.WIDTH / 2.0f`) triggers `touch(true)` (jump left); right half (`stageX >= Values.WIDTH / 2.0f`) triggers `touch(false)` (jump right).
* **Wall-pin / Slide Guard (`GameScreen.touch` & `render`):**
  * Jump is ignored if pushing *toward* a wall while touching it (`gear.getPosX() <= 0.01f && left` OR `gear.getPosX() >= WIDTH - 3.01f && !left`).
  * On any non-jump frame (`!this.jump`) while touching either wall (`posX <= LEFTWALL \|\| posX >= RIGHTWALL`), `render()` overrides velocity to **`setLinearVelocity(0.0f, -16.0f)`** (fast vertical wall slide).
* **Jump Physics:** On valid tap:
  1. Plays `Sounds.playJump()` (if `!Preference.muteSounds()`).
  2. Resets linear velocity to `(0, 0)` and applies `applyLinearImpulse(dx, 440.0f, pos.x, pos.y, true)` where `dx = -70.0f` (left tap) or `+70.0f` (right tap).
  3. If `Preference.rotate()`, clears prior actions and runs `Actions.rotateBy(left ? +400.0f : -400.0f, 1.0f)`.
  4. Records `touchTime = System.currentTimeMillis()` (used to snapshot partial `RotateByAction` progress upon pause).

### 1.3 Vertical Camera Scrolling & Obstacle Recycling

* Baseline follow threshold: `newUp = 32.14f - GEAR = 29.14f`.
* Whenever `gear.getPosY() > newUp` (`GameScreen.render` [`ev_0fa32aa4...`]):
  1. Computes `deltaY = (oldY == 0.0f) ? (gearY - newUp) : max(0, gearY - oldY)` (scrolling only upward, never downward).
  2. Shifts `root` downward by `-deltaY` (visually counter-scrolling the gear relative to camera) and calls `changePosY(deltaY)` which moves Box2D static obstacles upward by `+deltaY` while compensating draw Y by `changeY`.
  3. Calls `fixBricksPosition()`: whenever any row's upper square hazard `quads[i][1].getPosY() < -2.62f` (fully off-screen bottom), that row (`bricks[i]`, `scores[i]`, `quads[i]`) recycles above the previous row by `BRICK_DISTANCE + BRICK_HEIGHT = 39.9309f`, clears `scores[i].body.setUserData(false)`, randomizes gap X and floating `quad` X/Y, and updates brick/quad textures via `getTexture()`.
  4. *(First-play quirk)* Notice `newGame()` hides `this.quads[0][0]` (`hide()` + `setVisible(false)`) until row `0` recycles for the first time (`fixBricksPosition()` restores `quads[0][0].show()`!).

---

## 2. Procedural Difficulty Curve & Color Cycling

### 2.1 Obstacle geometry and recycling

Static REA/JADX inspection of `Amazing+Gear_2.0.0_APKPure.apk` (SHA-256 `5a5289279c1ea75ae42fe42de68f98ca3b167f63887c9fbe3ae260f41525ea4a`). Evidence IDs below are abbreviated. Coordinates are lower-left corners in world units with Y increasing upward.

**Constants.** `Values.init` (`ev_b59ba5c99`) sets `W = (w/h) * 64.28` and bar width `B = W - G`. The initializer disassembly (`ev_881be95a2`, DEX line 20) loads float bits `0x4208233a`, divides the bar height by two, then adds. With height `H = 3.931`, opening `G = 13`, square side `Q = 2.62` and margin `M = 1.2H`, the clear vertical distance is `D = 34.0344f + H/2 ≈ 35.9999`. Row pitch is `P = D + H ≈ 39.9309`. Neither varies with aspect ratio. Bar and square constructors are `ev_2f4002947` and `ev_cac045f32`.

**Layout.** For a left bar at `(x,y)`, the opening starts at `g = x+B` and is centered at `g+G/2`. Both bars measure `B × H`. The right bar starts at `(g+G,y)`. The score sensor starts at `(g,y+H)`. All three rows are placed before drawing square positions. The first lower square is hidden and has no active fixture until row 0 recycles (`changeBricksPosition` `ev_3942f438b`, `newGame` `ev_76b1ae333`).

**Endless mode.** Start at `y0 = 64.28 + 3 = 67.28`, then add D and H successively for each subsequent row (approximately 107.2109 and 147.1418). Each draw below uses an independent uniform `u ∈ [0,1)`. The score controls the random ranges only. Existing rows do not move laterally when the score changes.

```text
p = min(1, (2*score + 60)/100)             # 0.60 through 1.00 at score 20
R = W - G - 2*M
x = -B + M + (1-p)*R/2 + u*R*p
A = G - Q
t = u*(A*p)
squareX = g + t + (t < A*p/2 ? 0 : A - A*p)
lowerY = y - 4*Q - (1-p)*Q + u*2*Q*p
upperY = y + H + Q + (1-p)*Q + u*2*Q*p
```

Relative to the gap center, the square center is offset horizontally by `squareX - g - A/2`. The lower offset deliberately subtracts the margin. The lower square ends at or below `y-Q` and the upper starts at or above `y+H+Q`. Both fit inside the adjacent clear space even at maximum scatter. See `getPercent` `ev_9859fb319`, `getRandomBrickX` `ev_b1365914d`, `getRandomQuadX` `ev_caac7193a`, `getRandomQuadY` `ev_ef3e6d3d4`.

**Tutorial.** Steps 0–10 share one initial layout. Let `C = -B + M + R/2`. Each row uses its own g and y. “Draw” uses the corresponding formula above.

| Row | Left bar X | Bar Y | Lower square (X, Y) | Upper square (X, Y) |
|---|---|---|---|---|
| 0 | C | y0 | Draw both, hidden | g + 0.8Q, y + H + Q |
| 1 | C − 5 | y0 + P | g + 0.2Q, draw Y | g + 1.2Q, y + H + 3.1Q |
| 2 | C | y1 + 4P | Draw both | Draw both |

`GameScreen.step` (`ev_1a0f20832`) controls impulses and input timing. After step 10 it starts a new endless run. It does not create a layout per tap.

**Camera and recycling.** `GameScreen.render` (`ev_a8fcc05e4`) computes camera delta only above the ascent threshold. On first ascent it uses `gearY - newUp`, then `max(0, gearY - oldY)`. `changePosY` (`ev_dfed9a717`) subtracts that delta from every row, square and sensor. This camera delta is distinct from P.

```text
fixBricksPosition (ev_a7ff6e9a2)
for i in [0,1,2] in order:
    if upper[i].y < -Q:
        prev = (i + 2) % 3
        x = getRandomBrickX()
        y = (left[prev].y + D) + H
        left[i] = (x,y)
        right[i] = (x+B+G,y)
        scored[i] = false
        sensor[i] = (x+B,y+H)
        lower[i] = (getRandomQuadX(x), getRandomQuadY(y,false))
        upper[i] = (getRandomQuadX(x), getRandomQuadY(y,true))
        restore lower[0] and its fixture if i == 0 and hidden
        refresh both bar and both square textures for i
```

### 2.2 Brick Palette Progression (`BaseGameScreen.getColor`) [`ev_841c07e7...`]

`colorIndex = ((score + 2) % 20) / 4`:
* Score `0–1`: index `0` (`brick_blue`)
* Score `2–5`: index `1` (`brick_fiolet`)
* Score `6–9`: index `2` (`brick_red`)
* Score `10–13`: index `3` (`brick_gold`)
* Score `14–17`: index `4` (`brick_green`)
* Score `18–21`: wraps back to index `0` (`brick_blue`), repeating every 20 points.

---

## 3. Game States, Interactive Tutorial & End-of-Run Flows

### 3.1 Guided First-Launch Tutorial (`GameScreen.showHelp` & `step`) [`ev_161f227c...`, `steps/177`]

Triggered automatically when `Preference.isFirstLaunch() == true` (11 states `stepHelp = 0..10`):
1. **`stepHelp = 0`:** Displays `help1`, `help2`, ghost gears, and alternating `helpFingerLeft` / `helpFingerRight` animations (`0.5s` slide + `0.05s` wait + `0.6s` tap ripple + `1.15s` alternate pause).
2. **`stepHelp = 1..10`:** Each correct side tap advances `stepHelp`, unpauses physics for a fixed window (`step(time, showleft)` — `0.5s` on steps 1–2, 4–6, 8–9; `0.4s` on step 3; `0.3s` on step 7; `0.5s` on step 10) executing the real Box2D jump on the fixed tutorial obstacle layout (`changeBricksPosition` `stepHelp >= 0` branch), then pauses simulation (`stop = true`) and animates only the next required side's finger! Tapping the wrong side is ignored cleanly.
3. **Completion (`stepHelp > 10`):** Marks `Preference.setFirstLaunch(false)`, clears tutorial overlays, and calls `newGame()` cleanly to begin real endless play. Pressing Pause/Back mid-tutorial aborts to `MenuScreen` without clearing `firstlaunch`.

### 3.2 Impact Shake & Game Over (`GameScreen.shake` -> `gameover`) [`ev_10e1c1b5...`, `ev_fff84326...`]

* **Hitting Brick/Quad (`category 2`):** Disables touch (`noTouch = true`), switches to `showBricksSprite()` (`gearSprite` + `bricksSprite` / `quadsSprite` snapshots, hiding live Box2D sprites), drops `gearSprite` toward bottom floor (`moveBy(0, -deltaY, min(0.5f, 1.6f * deltaY / 60f))`), while shaking `rootSprite` horizontally/vertically damped (`(vx/30, vy/30)` -> `(0,0)` -> half -> `(0,0)` over `0.08s`) then runs `gameover()`.
* **Falling off bottom (`category 16`):** Calls `gameover()` immediately without shake.
* **`gameover()` -> `ScoresScreen.score(score)`** [`ev_3e2a5f05...`]:
  1. `hideBlack(0.27s)` -> optional interstitial if `showInter > 0 && (++countGame % showInter == 0)` -> `showOver(score)`.
  2. Awards Google Play Games medal achievements: `GOLD` (`>=30`), `SILVER` (`>=20`), `BRONZE` (`>=10`).
  3. If `score > 0`: submits score to Play Games leaderboard and awards `+score` gold coins (`changeBitcoin(score)` — 1 coin per point!).
  4. Updates `Preference.newScore(score)`: sets `bestScore`, increments `countPlayGame`, checks milestone achievements (`1, 50, 100, 250, 500, 1000, 1500, 2000` games).

### 3.3 Shop Flows, Dialogs & Monetization

* **Gear / Background Selection & Purchase (`ShopScreen.clickGear` / `clickBrick` [`ev_5475b73d...`, `ev_a3c602f8...`]):**
  * If item unlocked (`exists == true`): equips immediately (`select` checkmark updated, persisted via `changeGear`/`changeBrick` to SQLite `GEAR_SETTINGS`).
  * If locked & `canBuy(...) == true`: opens `DialogScreen` ("Do you want to buy it? YES / NO"). Confirming (`yes()`) deducts coins/diamonds with floating `-price` animation, sets `exists = true` in SQLite, unlocks tile, equips item, and updates UI.
  * If locked & `canBuy(...) == false`: triggers native Toast `ToastEnum.NEED_MORE_MONEY` ("Not enough money").
* **Tab 3 Specials (`ShopScreen.clickShopItem(0..5)` [`ev_c2fe98a5...`]):**
  * `[0]` Free gold (Facebook): If `!Preference.alreadyPostFB()`, opens `ShareDialog` (`fb_text` + Play Store URL); if `Sharer.Result.getPostId()` non-empty, `postFBDone()` credits `+1000` gold and sets `alreadyPostFB = true`. Otherwise shows `POST_FB_ALREADY` ("You have already done it").
  * `[1]` Gold exchange (`-12 💎` -> `+10,000 gold`).
  * `[2]` Diamond exchange (`-12,000 gold` -> `+10 💎`).
  * `[3]` IAP `gold1` (`ONE_DOLLAR`): `+10,000 gold`, `+1 💎`, removes ads permanently (`GearSettings.ads = false`).
  * `[4]` IAP `gold2` (`TWO_DOLLARS`): `+20,000 gold`, `+5 💎`, removes ads permanently.
  * `[5]` IAP `gold5` (`FIVE_DOLLARS`): `+200,000 gold`, `+20 💎`, removes ads permanently.

---

## 4. Notable Behavioral Bugs & Quirks Observed in Source

1. **`BaseShopScreen` Tab 2 scroll buttons wired to Tab 1:** [`ev_0b61154b...`] `btnUp` and `btnDown` click handlers call `scrollTab1Gear.up()` / `down()` rather than checking which tab is active (`scrollTab2Back` never scrolls via buttons — benign only because Tab 2 has 9 items fitting in 3 rows).
2. **`MenuScreen.show()` accumulates duplicate `Actions.forever` on `warning`:** [`ev_c4c23d57...`] `MenuScreen.hide()` resets all other buttons but never clears actions on `this.warning`, so revisiting Menu before opening Shop adds another concurrent bounce action (and repositions `btnShop.x + 2.0f` vs `+3.0f` in constructor).
3. **`GameScreen` pause `RotateByAction` time calculation quirk:** [`ev_ac2a7968...`, `steps/177`] In `stop()` and `step()`, `lastTime = (now - touchTime) / 1000f` computes *elapsed* time rather than *remaining* time (`1.0f - elapsed`), causing resumed rotation duration/angle to use elapsed seconds instead of remaining seconds.
4. **Achievement count mismatch:** [`ev_9162e8b3...`] `strings.xml` defines 3-, 10-, and 25-game achievement IDs, but `MainActivity.unlockPlayGame(int)` jumps directly from `1` game to `50` games.
5. **Unimplemented `showInter` / remote ad prefs:** [`ev_ac573f19...`] `Preference.showInter()` defaults to `0`, and no code path sets `showInter`, `banner`, or `inters` in Preferences (`MainActivity.initAds` uses hardcoded AdMob IDs directly unless `interstitialAd` was null on exit-false, in which case `Preference.inters()` would return `null`).
6. **`ToastEnum.FIVE_DOLLARS` unhandled:** [`ev_250f426d...`] Exists in `ToastEnum` but has no `case` in `MainActivity.showToast`.
