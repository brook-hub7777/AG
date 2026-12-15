# Screen & Navigation Route Inventory (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA resource/manifest inspection [`ev_374769eb...`, `ev_b304e44a...`], JADX method decompilation of `MainActivity`, `AmazingGearGame`, `BaseScreen`, `MenuScreen`, `BaseGameScreen`, `GameScreen`, `PauseScreen`, `ScoresScreen`, `BonusScreen`, `BaseShopScreen`, `ShopScreen`, and `DialogScreen`.
> **Runtime limitation:** No ADB/Android emulator was available on the host, so live UI layout screenshots at phone/tablet viewports were not captured. All navigation routes, layouts, and transitions are derived directly from decoded manifest and Java bytecode.

---

## 1. Android Entry Points & Host Activities

Declared in `AndroidManifest.xml` [`ev_b304e44a...`]:

| Component | Android Class / Type | Config / Constraints | Role |
| --- | --- | --- | --- |
| Application | `com.venvear.amazinggear.CheckoutApplication` | `allowBackup="true"` | Holds `org.solovyev.android.checkout.Billing` & app-scoped `Checkout` instance [`ev_80ddc86c...`] |
| Launcher Activity | `com.venvear.amazinggear.MainActivity` | `MAIN` / `LAUNCHER`, `screenOrientation="portrait"`, `configChanges="orientation\|keyboardHidden\|keyboard"`, `FLAG_FULLSCREEN`, `FEATURE_NO_TITLE` [`ev_3dcd99e5...`] | Hosts libGDX `GLSurfaceView` inside a `RelativeLayout`, AdMob `SMART_BANNER` docked at bottom (`ALIGN_PARENT_BOTTOM`), Google Play Games & Drive API client (release builds only), Google Analytics tracker, Facebook `ShareDialog`, and `SkuManager` |
| AdMob Overlay Activity | `com.google.android.gms.ads.AdActivity` | `Theme.Translucent`, handles config changes | Renders full-screen AdMob interstitials (`showInterstisial`) |
| Facebook Dialog Activity | `com.facebook.FacebookActivity` | `Theme.Translucent.NoTitleBar` | Hosts Facebook `ShareDialog` when sharing link for free gold |
| Install Referrer Receiver/Service | `CampaignTrackingReceiver` / `CampaignTrackingService` | Exported `com.android.vending.INSTALL_REFERRER` | Google Analytics campaign install attribution |
| Content Provider | `com.facebook.FacebookContentProvider` | Exported, app-ID-scoped authorities | Facebook Share attachment provider |

* **Deep links / App Links:** None declared (`MainActivity` has only `ACTION_MAIN` / `CATEGORY_LAUNCHER`). No `amazinggear://` or HTTP intent filters exist.

---

## 2. libGDX Screen & State Machine Routing

`AmazingGearGame` extends `com.badlogic.gdx.Game` [`ev_f4cca6d3...`] and maintains a single instance of each full-screen `BaseScreen` subclass, switched via `setScreen(...)` and tracked by `AmazingGearGame.GameState` [`ev_ff58d3a2...`]:

| `GameState` Enum | Screen / View Class | Entry Method | Banner Ad (`showBanner`) | Screen Orientation / Viewport |
| --- | --- | --- | --- | --- |
| `MENU` | `MenuScreen` [`MenuScreen.java`] | `AmazingGearGame.showMenu()` [`ev_99dab05f...`] (initial route from `create()` [`ev_ccd08a7f...`]) | `!BonusScreen.show` (`true` normally; `false` while initial `BonusScreen` popup is open) | Portrait, `ScalingViewport(Scaling.stretch, WIDTH, 64.28f)` [`ev_f3d012d6...`] |
| `GAME` | `GameScreen` extends `BaseGameScreen` [`GameScreen.java`] | `AmazingGearGame.showGame()` [`ev_977496a4...`] (also calls `gameScreen.newGame()`) | `false` (hidden; shown `true` during `PauseScreen`) | Same normalized viewport |
| `OVER` | `ScoresScreen` extends `BaseMoneyScreen` [`ScoresScreen.java`] | `AmazingGearGame.showOver(int score)` [`ev_0bcf728b...`] (`score >= 0` from Game Over; `score = -1` from Menu `Scores` button) | `true` | Same normalized viewport |
| `SHOP` | `ShopScreen` extends `BaseShopScreen` extends `BaseMoneyScreen` [`ShopScreen.java`] | `AmazingGearGame.showShop()` [`ev_59982999...`] | `false` | Same normalized viewport |

### Overlay / Modal Views (Child Actors on Host Screen's `Stage`)

These do **not** call `Game.setScreen(...)`; instead they toggle visibility or dynamically add/remove actors inside the active screen's `Stage`:

| Overlay / Modal Class | Parent Screen(s) | Trigger Condition | Banner Behavior | Dismiss / Resolution |
| --- | --- | --- | --- | --- |
| `BonusScreen` [`ev_5e9b4272...`] | `MenuScreen` (constructed at end of `MenuScreen.<init>`) | `GearSettings.getBonus() == true` (first launch, or `now - last > 86,400,000 ms` in `MainActivity.onCreate` [`ev_3dcd99e5...`]) | Calls `showBanner(false)` on show; restores `showBanner(true)` on click | Tapping `btnGet` removes all 5 actors, clears `BonusScreen.show`, awards `bonuscount * 25` coins, sets `bonus=false`, `last=now` |
| `PauseScreen` [`ev_a875b1d6...`] | `GameScreen` (pre-created in `GameScreen.<init>`) | Pause button tap or hardware Back during gameplay (`stepHelp < 0`), or `GameScreen.pause()` lifecycle | `GameScreen.stop()` calls `showBanner(true)`; `play()` calls `showBanner(false)` | `btnPlay` or hardware Back calls `gameScreen.play()`; `btnHome` calls `gameScreen.showMenu()` (with `blackBack` fade) |
| `DialogScreen` [`ev_139b6fe0...`] | `ShopScreen` (created dynamically on locked affordable Gear/Back tap) | `ShopScreen.clickGear` / `clickBrick` when item locked AND `canBuy(...) == true` | Unchanged (hidden) | `btnYes` removes modal actors & executes `ActionListener.yes()`; `btnNo` removes modal actors & executes `not()` |

---

## 3. Navigation Graph & Screen Transitions

```mermaid
flowchart LR
    Launch["MainActivity.onCreate()<br/>Seeds SQLite & Preferences"] --> create["AmazingGearGame.create()"]
    create --> Menu["MENU: MenuScreen"]
    Menu -- "GearSettings.bonus == true" --> Bonus["Overlay: BonusScreen"]
    Bonus -- "Tap GET" --> Menu

    Menu -- "Tap PLAY (fade 0.27s)" --> Game["GAME: GameScreen.newGame()"]
    Menu -- "Tap SCORES (fade 0.27s, score=-1)" --> Over
    Menu -- "Tap SHOP (fade 0.27s)" --> Shop["SHOP: ShopScreen"]
    Menu -- "Tap RATE" --> PlayStore["External Intent:<br/>market:// -> play.google.com"]
    Menu -- "Hardware Back" --> ExitAd["Interstitial Ad (if loaded) -> finish()"]

    Game -- "Pause / Back (during tutorial)" --> Menu
    Game -- "Pause / Back (stepHelp < 0)" --> Pause["Overlay: PauseScreen"]
    Pause -- "Tap PLAY / Back" --> Game
    Pause -- "Tap HOME (fade 0.27s)" --> Menu
    Game -- "Collision / Fall -> shake() -> fade 0.27s" --> Over["OVER: ScoresScreen"]

    Over -- "Tap BIG PLAY (fade 0.27s)" --> Game
    Over -- "Tap HOME / Back (fade 0.27s)" --> Menu
    Over -- "Tap LEADERBOARD" --> PlayGames["Google Play Games Leaderboard Activity"]
    Over -- "Tap SHARE" --> ShareSheet["Android ACTION_SEND Chooser + PNG Screenshot"]

    Shop -- "Tap PLAY (fade 0.27s)" --> Game
    Shop -- "Tap HOME / Back (fade 0.27s)" --> Menu
    Shop -- "Tap affordable locked item" --> Dialog["Overlay: DialogScreen"]
    Dialog -- "YES / NO" --> Shop
    Shop -- "Tab 3 Row 0 (FB Share)" --> FB["Facebook ShareDialog"]
    Shop -- "Tab 3 Rows 3-5 ($0.99/$1.99/$4.99)" --> IAB["Google Play Billing Flow"]
```

### Transition Curtain Mechanics (`BaseScreen`)

Every screen transition uses a full-screen curtain sprite (`BaseScreen.blackBack`: `#000000` `black_back` in normal mode; `#FFFFFF` `back_white` in inverted shader mode [`ev_47ada6b8...`]):

1. **Outgoing (`BaseScreen.hideBlack(Runnable)`)** [`ev_06456ce9...`]: Fades `blackBack` to alpha `0` immediately, attaches it atop `stage`, animates alpha `0.0f -> 1.0f` over `alphaTime = 0.27f` seconds, then runs the screen-switch callback (`showGame`, `showMenu`, `showOver`, `showShop`).
2. **Incoming (`BaseScreen.show()`)** [`ev_b5750856...`]: Sets `Gdx.input.setInputProcessor(stage)`, re-attaches `blackBack` atop `stage` at alpha `1.0f`, and animates alpha `1.0f -> 0.0f` over `alphaTime = 0.27f` seconds.

**Observer note on input blocking during transitions:** Neither `BaseScreen.hideBlack` nor `BaseScreen.show` sets `Gdx.input.setInputProcessor(null)` during the `0.27s` fade, though `blackBack` is added as the topmost `Actor` (it has no `Touchable.disabled`, so if `Stage` hit detection hits `blackBack` — Wait: `blackBack` has no `InputListener`, so libGDX `Stage.hit()` checks `Touchable.enabled` by default and returns `blackBack`, blocking touches to underlying actors while attached; once faded in `show()`, `getRunnableAction()`'s exact removal behavior is in `BaseScreen.getRunnableAction` / `MenuScreen`). Note also `GameScreen.gameover()` sets `this.noTouch = true` before calling `hideBlack(...)` [`ev_fff84326...`].

---

## 4. Hardware Back Button Mapping

`MainActivity.onKeyDown(KEYCODE_BACK=4, ACTION_DOWN=0)` [`ev_3bf894fe...`] forwards directly to `amazingGearGame.onBackPress()` [`ev_8117bc1d...`]:

| Active `GameState` | Handler | Behavior |
| --- | --- | --- |
| `MENU` | `MenuScreen.backClick()` [`ev_8461ee67...`] | Calls `AmazingGearGame.showInterstisial(true)`: shows AdMob interstitial if `adsExists && interstitialAd.isLoaded()` (then `finish()` on close), else calls `finish()` immediately. |
| `GAME` | `GameScreen.backClick()` [`ev_eb6e2e2a...`] | If `pauseScreen.isShow()`, resumes (`play()`); else pauses (`stop()`, or exits tutorial to menu if `stepHelp >= 0`). |
| `OVER` | `ScoresScreen.backClick()` [`ev_12306fbf...`] | Fades to black (`0.27s`) -> `showMenu()`. |
| `SHOP` | `BaseShopScreen.backClick()` [`ev_c02aecbc...`] | Fades to black (`0.27s`) -> `showMenu()`. |
| `null` | `AmazingGearGame.onBackPress()` | Safety fallback calling `showMenu()`. |

---

## 5. Responsive Viewport & Screen Orientation Behavior

* **Orientation lock:** Portrait only (`android:screenOrientation="portrait"`).
* **Viewport scaling:** `BaseScreen.<init>` constructs `new Stage(new ScalingViewport(Scaling.stretch, Values.WIDTH, 64.28f, new OrthographicCamera()), batch)` [`ev_f3d012d6...`].
  * Vertical coordinate space is fixed at `64.28` world units bottom-to-top (`Y=0` bottom, `Y=64.28` top).
  * Horizontal coordinate space scales dynamically with device aspect ratio at startup: `WIDTH = (screenWidthPx / screenHeightPx) * 64.28f` (`38.57f` default at `3:5`, ~`36.1575f` at `9:16`, ~`48.21f` at `3:4` tablet).
  * Centered UI elements use `(Values.WIDTH - elementWidth) / 2.0f` so menus, cards, and tutorial overlays remain horizontally centered across aspect ratios while gameplay playfield wall distance widens slightly on wider `3:4` tablets (`BRICK_WIDTH = WIDTH - 13.0f`, `RIGHTWALL = WIDTH - 3.0f - 0.01f`).
  * `BaseScreen.resize(width, height)` is empty [`ev_0bd35078...`], so window size changes after launch do not recompute `WIDTH` or update the `Stage` viewport.
* **Atlas selection:** `1080p` (`>1020px`), `720p` (`>600px`), or `480p` (`<=600px`) selected once at `Assets.load()`.
