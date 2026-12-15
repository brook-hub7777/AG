# Prioritized Independent Rebuild Implementation Plan (`Amazing Gear` v2.0.0)

This roadmap sequences an independent, clean-room rebuild (targeting modern **Android SDK 35+ / 64-bit**, or cross-platform **Flutter / Unity / modern libGDX 1.12+** / **Godot**). Tasks are ordered by dependency and risk, ensuring playable core mechanics work end-to-end before adding store, social, and monetization layers.

---

## Priority 0 — Project Foundation, Design Tokens & Rendering Pipeline

**Goal:** Establish portrait aspect-independent rendering, theme shader, audio loader, and asset abstractions.

1. **Modern Runtime & Project Setup:**
   * Choose framework (recommended: **libGDX 1.12+ w/ Box2D `arm64-v8a` + `armeabi-v7a`**, or **Unity / Godot / Flutter Flame**).
   * Lock Activity / viewport to **Portrait**, configure Android `targetSdk >= 35`, AndroidX, edge-to-edge / cutout safe-area margins, and 64-bit ABIs.
2. **Normalized Viewport & Responsive Coordinates (`Values`):**
   * Implement fixed-height virtual camera (`64.28` world units, `WIDTH = aspect * 64.28f`) matching `Scaling.stretch` horizontal scaling (`~36.16` @ `9:16`, `38.57` @ `3:5`, `48.21` @ `3:4` tablet).
   * Add runtime window-resize support (`resize(w, h)`) so multi-window / foldable viewports don't stretch distorted.
3. **Design Tokens & Inverted Color Shader:**
   * Define the complete normal + inverted palette (Section 2 of `03-design-system.md`), button press spring (`0.9f`, `0.05s`), and screen transition curtain (`0.27s` fade in/out).
   * Implement the `1.0 - texColor.rgb` fragment shader toggle (or semantic dual-palette token swap so native UI/ads/toasts match theme cleanly!).
4. **Asset & Audio Pipeline:**
   * Recreate clean vector/SVG or multi-resolution sprite assets (replacing pre-rasterized text PNGs with real localized fonts — EN/RU/`strings.xml` — plus clean 12-tooth gear, bricks, coin/diamond glyphs, medals, cards, and settings icons).
   * Load/synthesize the 4 SFX clips (`jump`, `brick`, `score`, `button`) + optional BGM slot cleanly.

---

## Priority 1 — Core Gameplay Engine & Box2D Physics Loop

**Goal:** Achieve 1:1 gameplay feel, procedural obstacles, collision response, and difficulty scaling.

1. **Physics World & Fixed-Timestep Loop:**
   * Box2D world with `gravity = (0, -150.0f)`, `CircleShape` gear (`r = 1.5`, `DynamicBody`), `StaticBody` walls/floor/bricks/squares/sensors matching exact bitmasks (`gear=1`, `hazard=2`, `scoreSensor=4`, `wall=8`, `floor=16`).
   * **Upgrade:** Use a **fixed-timestep accumulator (`1/60f`)** instead of raw variable `getDeltaTime()` so 120Hz phones match 60Hz jump trajectories identically.
2. **Controls & Wall-Slide Feel:**
   * Split-screen left/right touch listener (`x < WIDTH/2`), zeroing velocity before `applyLinearImpulse(±70, 440)`, ignoring inward taps flush against `LEFTWALL`/`RIGHTWALL`, clamping wall-slide velocity (`-16.0f`), and `±400° / 1.0s` rotation action *(fixing original's pause resume time bug to use remaining duration `1.0f - elapsed`)*.
3. **Virtual Camera Ascent & Endless Recycling:**
   * Upward-only camera follow above `newUp = 29.14f`, synchronized physics/render Y-offset tracking (`BodySprite.changeY` or camera viewport move), and `3`-row circular recycling every `39.9309f` units once `quads[i][1]` passes `-2.62f`.
4. **Procedural Difficulty & Color Cycle:**
   * `percent = min(1.0, (score * 2 + 60) / 100)` variance window (`[0.60..1.00]`) for gap horizontal placement and edge-biased `quad` placement; 5-color brick cycling every 4 points (`((score + 2) % 20) / 4`).
5. **Impact Shake & Game Over Sequence:**
   * Snapshot sprite freeze, gear drop animation, damped `rootSprite` shake (`0.08s`), and `0.27s` curtain fade to `ScoresScreen`.

---

## Priority 2 — Screen Flows, Interactive Tutorial & Pause System

**Goal:** Deliver the complete offline single-player game loop across all screens and overlays.

1. **`MenuScreen` & `BonusScreen`:**
   * Logo lockup, 4 primary buttons (`Rate`, `Play`, `Scores`, `Shop`), 4 settings toggles (`Sound`, `Invert`, `Score visibility`, `Rotation`), bouncing Shop `!` warning badge (clearing duplicate actions properly on hide!).
   * `BonusScreen` 24-hour (`> 86,400,000 ms`) daily reward modal granting `bonuscount * 25` coins.
2. **Interactive 11-Step First-Launch Tutorial (`GameScreen.showHelp`):**
   * Deterministic beginner obstacle layout, alternating left/right finger/tap cues, fixed simulation windows (`0.3s`–`0.5s`) per step, and smooth transition into `newGame()`.
3. **`PauseScreen`:**
   * Dimmed overlay (`15%`), `Home` & `Play` CTAs, hardware Back pause/resume support, and background lifecycle auto-pause.
4. **`ScoresScreen` (Dual Mode):**
   * Game Over breakdown (`Score`, `Best`, `+score` coin reward, medal tier `<10 / >=10 / >=20 / >=30`, `Home`/`Leaderboard`/`Share`/`Big Play`) and Menu "View Best" mode (`BEST` oversized score + medal).

---

## Priority 3 — Economy, Persistence & Shop UI

**Goal:** Persist unlocks, settings, balances, and build the 3-tab Shop screen.

1. **Local Storage Layer:**
   * Replace greenDAO + raw `SharedPreferences` with **Room (SQLite)** (or SQLite/Hive/DataStore depending on target stack) maintaining the 3 logical tables (`gears`, `backs`, `settings`) and preference flags (`firstlaunch`, `bestScore`, `countPlayGame`, toggles, warning/reward flags).
2. **`ShopScreen` & `DialogScreen`:**
   * Card container with clipping header/footer patches, persistent `Bitcoin` (gold) & `Diamond` counters + floating `+/-` delta animations (`BaseMoneyScreen`).
   * **Tab 1 (`6` Gears)** & **Tab 2 (`9` Backs):** 3-column `ItemGroup` grid with lock scrims, centered price labels, checkmark selection badge, and *"Do you want to buy it? YES/NO"* confirmation dialog (plus fix `BaseShopScreen` scroll arrows to drive the currently active tab + optional touch drag-scrolling!).
   * **Tab 3 (`6` Specials):** Free gift row, Coin <-> Diamond converters (`12💎 -> 10,000g`, `12,000g -> 10💎`), and 3 IAP bundles (`gold1`, `gold2`, `gold5`).

---

## Priority 4 — Platform Services, Monetization & Sharing

**Goal:** Wire up modern compliant Android / Store integrations with newly provisioned credentials.

1. **Google Play Billing Library v7+ (`Play Billing`):**
   * Provision `gold1`, `gold2`, `gold5` SKUs in Play Console.
   * Implement `BillingClient` query + purchase + **server-side or secure signature verification** + `consumeAsync` for consumables, granting rewards and setting `ads = false`.
2. **AdMob (`Google Mobile Ads SDK` modern API):**
   * Configure newly provisioned banner (`AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize`) & interstitial IDs; gate ad init/display strictly on `GearSettings.ads == true`; implement the configurable Game Over frequency (`showInter`) properly if desired.
3. **Google Play Games Services v2 (`Play Games v2`):**
   * Provision leaderboard + medal (`Bronze`, `Silver`, `Gold`) & play-count achievements (`1`, plus optionally wire unused `3, 10, 25`, `50..2000`).
4. **Modern Android OS Sharing & Rating:**
   * Use **Android `FileProvider`** + `ShareCompat` (removing legacy `WRITE_EXTERNAL_STORAGE` permission & avoiding `FileUriExposedException` on Android 7+) to share score screenshots.
   * Provision optional social share CTA and **Play In-App Review API** (`ReviewManager`) alongside Play Store fallback intent.
5. **Privacy & Modern Telemetry:**
   * Replace retired Universal Analytics v4 (`tracker.xml`) with **Firebase Analytics / Crashlytics** (or privacy-preserving telemetry) and add Google UMP consent dialog where required for ads.

---

## Priority 5 — QA, Testing & Verification Matrix

* **Unit & Physics Tests:** Verify `Values` layout across `9:16`, `9:19.5` (tall notched screens), and `3:4` tablet aspect ratios; verify `getColor()`, `getPercent()`, coin/diamond purchase atomic deductions, and 24-hour bonus rollover.
* **UI & Visual Parity Tests:** Verify Normal vs. Inverted palette contrast, Shop Tab 1/2/3 layout, Tutorial 11-step progression, and EN/RU text fitting.
* **Play Store Pre-Launch Checks:** Verify `arm64-v8a` native libs, Android 14/15 foreground/edge-to-edge behavior, Play Billing test card purchase + consumption recovery after kill, and `FileProvider` share sheet on physical/emulator devices.
