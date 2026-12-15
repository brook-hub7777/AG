# UI Component Inventory (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA class/method decompilation of `com.venvear.amazinggear.actor.*`, `listener.TouchGameListener`, `util.ButtonListener`, `screen.*`, `screen.game.*`, `screen.shop.*`, `util.Values`, plus direct pixel inspection (`crop_ui_sheet.mjs`, `crop_tab3_check.mjs`).

All in-app UI is rendered on libGDX Scene2D `Stage` using custom `Actor` and `Group` subclasses rather than Android XML `View` widgets (the only native Android views are the root `RelativeLayout`, libGDX `GLSurfaceView`, AdMob `AdView`, and Android `Toast`).

---

## 1. Core Custom Actor Primitives

| Component | Base Class | Evidence | Fields / State | Visual & Behavior Contract |
| --- | --- | --- | --- | --- |
| `Sprite` | `Actor` | [`ev_08b18ed2...`], [`ev_b5bb32a6...`] | `textureRegion`, `SpriteSize(width, height)` | Draws `textureRegion` scaled cleanly around its visual center: when `scaleX != 1 \|\| scaleY != 1`, offsets draw origin by `((1 - scale) / 2) * width/height` so centered press-shrink animations (`0.9f`) don't drift toward bottom-left. Safely skips drawing if `textureRegion == null` (used as invisible touch hitboxes for Shop tabs & `table` layout anchor). |
| `AnimSprite` | `Actor` | [`ev_41265a02...`], [`ev_83ea1390...`], [`ev_1f884e25...`] | `Animation`, `stateTime` | Generic looping frame-animation actor with centered scaling (`draw`), resetting `stateTime` upon completion. Present in binary, unused by any active screen in v2.0.0. |
| `BodySprite` | `Actor` | [`ev_6697dd32...`], [`ev_d57d8209...`] | Box2D `Body` (`StaticBody`), `Fixture`, `canHide`, `changeY`, `categoryBits`, `maskBits` | Wraps a Box2D physics body (`body.getPosition()` center) with a `SpriteSize`. Compensates virtual camera ascent via `changeY`: shifts Box2D body `+deltaY` on camera rise and subtracts `changeY` when rendering so sprite & physics stay synchronized inside a stationary Box2D coordinate frame. |
| `BoxBodySprite` | `BodySprite` | [`ev_42d45de9...`], [`ev_e2c25774...`] | `PolygonShape` box half-extents | Rectangular solid (`Bricks`, `Quads`, `Walls`, `BottomBrick`) or sensor (`isSensor=true` constructor overload used by `scores[0..2]` gates). |
| `CircleBodySprite` | `BodySprite` | [`ev_35e935fd...`], [`ev_a2dac51f...`] | `CircleShape` (`radius = height / 2`) | Circular Box2D body used by the player gear (upgraded to `DynamicBody` in `BaseGameScreen.<init>`). |
| `TextNumber` | `Actor` | [`ev_6175afcc...`], [`ev_16196646...`], [`ev_6685382b...`] | `numbersCount`, `value`, `posRevers` (right-align), `showNulls` (zero-pad), `betweens` (`1.1f` default), `HashMap<String, Sprite>` | Formats integer as zero-padded `%0<N>d` digit sequence (`_0.._9`, `b0..b9`, or `d0..d9`). Supports left-to-right stripped-leading-zero mode (`showNulls=false`), leading-zero mode (`showNulls=true`, used on coin/diamond balances `000000` / `0000`), and right-to-left growth (`posRevers=true`, used on in-game top-right HUD score). |
| `ButtonListener` | `InputListener` | [`ev_b68e5312...`], [`ev_f09e8953...`], [`ev_aac8bf24...`] | `sprite`, `down`, `enter` | Shared press handler on all buttons: on `enter` while pressed, animates `sprite` scale to `0.9f` (`0.05s`); on `exit`, restores `1.0f` (`0.05s`); on `touchUp`, restores `1.0f` (`0.05s`) and if pointer remained inside (`enter`), plays `Sounds.playButton()` and fires `onClick()`. |
| `TouchGameListener` | `InputListener` | [`ev_c84bb904...`], [`ev_5ff3f269...`] | Abstract `onTouch(boolean left)` | Full-screen touch catcher during gameplay; classifies touch as `left = (x < Values.WIDTH / 2.0f)` on `touchDown`. |

---

## 2. Composite Shop & List Components

| Component | Container / Parent | Evidence | Children & Composition | Interaction & Layout Rules |
| --- | --- | --- | --- | --- |
| `ItemGroup` | `Group` | [`ev_27503492...`], [`ev_7a4dd875...`] | `back` (`shop_item_back`, `10.176 x 10.176`) + `sprite` (gear/background swatch `7.1232 x 7.1232` centered) + `lock` (`shop_item_lock`) + `select` (`shop_item_select` checkmark) + `textPriceBitcoin` (`6` digits, `1.2 x 1.8`) + `textPriceDiamond` (`6` digits, `1.2 x 1.8`) | `setLock(locked, price, diamonds)` shows translucent lock overlay + white price strip at bottom (`y = 0.6f` gold / `0.5f` diamond), horizontally centering the price integer (`x` shifts left by `width/2` per decade!). `setSelect(true)` toggles checkmark overlay (`select`). |
| `ScrollGroup` | `Group` (`32.03 x 36.74`) | [`ev_e1f68091...`], [`ev_d84e043b...`], [`ev_e9703f32...`] | Grid of `ItemGroup[]` (`3` columns, `x = 0.751 + col * 10.176`, `y = 25.814 - row * 10.176`) | Supports paginated vertical stepping via `up()` / `down()` by `SHOP_ITEM.height` (`10.176`). `checkButtons(btnUp, btnDown)` hides scroll arrows when at `minY` / `maxY`. Note: only sets `maxY > minY` when `count / 3 > 3` (`count >= 12`), so both Tab 1 (`6` gears) and Tab 2 (`9` backs) stay fixed with arrows hidden. Item press scales tile to `0.98f` on `touchDown`, restores `1.0f` on `touchUp`, and fires `ItemClickListener`. **No drag-scroll;** tap outside tile release still fires `touchUp` without bounds check! |
| `ScrollTab3` | `Group` (`32.03 x 36.74`) | [`ev_a95ef7fb...`], [`ev_070b17cc...`] | Vertical stack of `6` `Sprite` rows (`31.05 x 5.0` each) | Static non-scrolling vertical list: `x = SHOP_ITEM_PADDING` (`0.96286f`), `y[i] = 30.77714f - i * (5.0f + 0.96286f)` for `i = 0..5`. On `touchDown`, squashes row to `(0.985f, 0.96f)`; on `touchUp`, restores `(1.0f, 1.0f)` and invokes `ItemClickListener`. |

---

## 3. Screen-by-Screen UI Inventory

### A. `MenuScreen` (Z-order bottom to top)

1. Background (`Assets.backWhite`, `WIDTH x 64.28`)
2. `btnRate` (`rate_en/ru`, `15.035 x 4.321`, centered at `y = 33.64`)
3. `btnPlay` (`play`, `15.035 x 4.321`, left column: `x = WIDTH/2 - 16.535`, `y = 25.319`)
4. `btnScores` (`scores`, `15.035 x 4.321`, right column: `x = WIDTH/2 + 1.5`, `y = 25.319`)
5. `btnShop` (`shop`, `15.035 x 4.321`, centered at `y = 16.998`)
6. `logo` (`24.146 x 10.68`, centered horizontally, `y = ((64.28 + 33.64) / 2 + 3.0) - 5.34 = 46.62`)
7. Settings Row (`4` circular `3.5356 x 3.5356` icons spaced by `2.0` gaps, centered horizontally at `y = 6.731`): `sound`, `invertColors`, `score`, `rotate`
8. `warning` (`!` badge, `1.0 x 4.357`, overlaid on upper-left of `btnShop` with looping bounce animation while `Preference.warningShop()` is true)
9. *(Conditional Modal)* `BonusScreen` overlay (`blackBack@15%`, `buy_back` card `27.499 x 18.999`, `bonusText`, `TextNumber` gold bonus `1.6 x 2.4`, green `GET` button `26.106 x 4.214`)

### B. `GameScreen` / `BaseGameScreen` (Z-order bottom to top)

1. `back` (equipped background swatch, `WIDTH x 64.28`)
2. Tutorial overlays: `help1` (`24.28 x 11.133`, `y = 33.51`), `help2` (`24.28 x 3.03`, `y = 25.04`), `helpGearLeft` & `helpGearRight` (`3.0 x 3.0` @ `50%` alpha)
3. Static Box2D bounds (`bottomBrick`, `leftWall`, `rightWall` — positioned off-edge; `scores[0..2]` are world-only sensors never added as `Stage` actors)
4. Obstacle pairs: `bricks[0..2][0..1]` (`(WIDTH-13) x 3.931`) & `quads[0..2][0..1]` (`2.62 x 2.62`)
5. `rootSprite` (initially hidden static snapshot group used during `shake()` impact animation)
6. `root` containing `gear` (`3.0 x 3.0` circular body sprite, initially centered at `y = 32.14`) and `gearSprite` (`shake()` clone)
7. Animated tutorial cues: `helpFingerLeft`, `helpTapLeft`, `helpFingerRight`, `helpTapRight`
8. Full-screen `TouchGameListener` input actor (`WIDTH x 64.28`)
9. HUD: Top-left `pauseBtn` (`pause`, `6.2 x 6.2` at `x = 0, y = 58.08`); Top-right `textScore` (`TextNumber`, 3 right-aligned digits `2.0 x 2.6` at `x = WIDTH - 1.2, y = 60.18`)
10. *(Modal Overlay)* `PauseScreen`: `back` (`blackBack@15%`), `btnHome` (`15.035 x 4.321` at `y = 33.14`), `btnPlay` (`15.035 x 4.321` at `y = 24.819`)

### C. `ScoresScreen` (Dual Mode: Game Over `score >= 0` vs View Best `score < 0`)

1. Background (`backWhite`, `WIDTH x 64.28`)
2. Action bar below table (`y = 23.3869`): `btnHome` (`home_short`, `10.2852 x 3.8889`), `btnLeaderboard` (`leaderboard`, `8.6139 x 3.8889`), `btnShare` (`share`, `10.2852 x 3.8889`) with `1.5` gaps
3. Primary CTA (`btnPlay`, `play_big`, `31.82 x 5.143` at `y = 13.2439`)
4. Center card (`scoresTable`, `27.5 x 19.0`, centered at `y = 32.14`)
5. Card header (`title`: `game_over` or `scores`, centered above card midpoint)
6. Card content:
   * *Game Over mode:* `textScore` (`y = 43.96`), `textBest` (`y = 37.61`), `medal` (`6.07 x 6.07` at `x = WIDTH/2 + 4.0, y = 38.605`)
   * *Scores View mode:* white mask `patch` (`14.0 x 12.0` hiding "Score/Best" labels on the raster card), `best` label sprite + centered oversized `textBestScore` (`4.23 x 5.5`), plus `medal` for `bestScore`
7. Card footer currency strip (`y = table.y + 0.81`): `textBitcoin` (6 padded digits `1.4 x 2.1`) & `textDiamond` (4 padded digits `1.4 x 2.1`) + animated floating `+score` popups from `BaseMoneyScreen` (`changeBitcoin` / `changeDiamond`)

### D. `ShopScreen` / `BaseShopScreen` (Z-order bottom to top)

1. Background (`backWhite`, `WIDTH x 64.28`)
2. Scrollable / tab content (`32.03 x 36.74` viewport at `y = 13.77`): `scrollTab1Gear`, `scrollTab2Back`, `scrollTab3Shop` (only active tab visible)
3. White clipping masks (`patchTop` above header bottom, `patchBottom` below footer top) so scrolled rows clip cleanly outside the bordered card
4. Frame chrome: `tableBackTop` (`32.03 x 2.0`), `tableBackBottom` (`32.03 x 2.0`), `tableBackBottomLeft` (`0.1071 x 33.028`), `tableBackBottomRight` (`0.1071 x 33.028`)
5. Title header (`shopText`, centered above card)
6. Tab icons & hitboxes (`tab1Gear`, `tab2Back`, `tab3Shop` + transparent `tab1`, `tab2`, `tab3` hitboxes `10.676 x 2.0` each) and active underline (`tabSelector`, `10.676 x 0.3` black bar)
7. Scroll arrows (`btnUp`, `btnDown` `10.821 x 3.107`, `btnDown` rotated `180°` — visible only when active `ScrollGroup` can scroll)
8. Currency footer (`textBitcoin`, `textDiamond` + floating `+/-` deltas from `BaseMoneyScreen`)
9. Bottom CTA row: `btnHome` (`15.035 x 4.321`) + `btnPlay` (`15.035 x 4.321`)
10. *(Modal)* `DialogScreen` (`blackBack@25%`, `buy_back` card `27.499 x 18.999`, `text_buy`, `btnYes` & `btnNo` `12.0 x 4.8`)
