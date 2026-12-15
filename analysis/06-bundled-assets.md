# Bundled Asset Inventory (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA archive graph [`ev_e9d3e449...`], APK extraction [`ev_8207816f...`] (`C:\Users\HP\AppData\Local\Temp\rea-extracted-b8e6fd92-2c75-4cad-9796-6c80a1b4f738`), REA package/resource inspection [`ev_374769eb...`, `ev_b92c94d3...`, `ev_e366f8fa...`], REA JADX decompilation of [`Assets`](Assets.java) (`ev_47963903...`, `ev_96651419...`), [`Sounds`](Sounds.java) (`ev_30ae7fb5...`), [`MenuScreen`](MenuScreen.java), direct header/pixel/size inspection of extracted files.

---

## 1. Archive & Executable Footprint

| Artifact / Root Entry | Observed Byte Size | Role / Notes |
| --- | ---: | --- |
| `Amazing+Gear_2.0.0_APKPure.apk` | `7,007,725` B | Target APK (`sha256: 5a5289279c1ea75ae42fe42de68f98ca3b167f63887c9fbe3ae260f41525ea4a`) |
| `classes.dex` | `6,939,732` B | Single DEX file (`3,029` classes total; `47` top-level `com.venvear.amazinggear.*` classes / `153` including inner/anonymous classes) |
| `resources.arsc` | `250,964` B | Compiled Android resource table (`80` locales decoded across library + app strings) |
| `AndroidManifest.xml` | `5,268` B | Compiled binary manifest |

---

## 2. Native Shared Libraries (`lib/`)

libGDX (`1.x` era native bindings + Box2D) ships **only 32-bit native libraries** (`6` `.so` files total):

| ABI Directory | Library | Byte Size | Purpose |
| --- | --- | ---: | --- |
| `lib/armeabi/` | `libgdx.so` | `255,176` B | libGDX core OpenGL ES / Pixmap / buffer native bridge (ARMv5) |
| `lib/armeabi/` | `libgdx-box2d.so` | `283,896` B | Box2D C++ rigid-body physics engine JNI bridge (ARMv5) |
| `lib/armeabi-v7a/` | `libgdx.so` | `226,512` B | libGDX core native bridge (ARMv7) |
| `lib/armeabi-v7a/` | `libgdx-box2d.so` | `206,080` B | Box2D native bridge (ARMv7) |
| `lib/x86/` | `libgdx.so` | `247,580` B | libGDX core native bridge (x86) |
| `lib/x86/` | `libgdx-box2d.so` | `275,776` B | Box2D native bridge (x86) |

**Rebuild note / gap:** No `arm64-v8a` or `x86_64` binaries are bundled. Modern Google Play builds and 64-bit-only Android devices (Android 14+ devices lacking 32-bit ABI support) require 64-bit native libraries or a modern cross-platform runtime.

---

## 3. Resolution-Bucketed Texture Atlases (`assets/data/`)

`Assets.initScreenResolution(String locale)` [`ev_47963903...`] selects one of three TexturePacker atlases based on the smaller screen dimension (`min(width, height)`):

| Screen Width Threshold | Atlas Path | Packed PNG Sheet(s) | Atlas Bytes | PNG Dimensions & Sizes | Scale Ratio |
| --- | --- | --- | ---: | --- | --- |
| `w > 1020` | `assets/data/1080p/data.atlas` | `data.png` + `data2.png` | `13,626` B | `data.png`: `2048x2048` (`801,956` B)<br>`data2.png`: `2048x2048` (`598,000` B) | `2.25x` vs `480p` (`1.5x` vs `720p`) |
| `600 < w <= 1020` | `assets/data/720p/data.atlas` | `data.png` | `13,519` B | `data.png`: `2048x2048` (`965,206` B) | `1.5x` vs `480p` |
| `w <= 600` | `assets/data/480p/data.atlas` | `data.png` | `13,311` B | `data.png`: `2048x1024` (`553,492` B) | `1.0x` baseline |

All PNG atlas sheets are `8-bit` RGBA (`bit=8`, `colorType=6`). Every atlas contains **135 named regions** (`rotate: false`, matching `size` and `orig` dimensions with zero whitespace trimming).

### 3.1 Complete 135-Region Atlas Catalog

#### Gameplay Entities (24 regions)

| Region Name | 1080p (px) | 720p (px) | 480p (px) | Mapping in `Assets` / Notes |
| --- | --- | --- | --- | --- |
| `gear_black` | `208x208` | `139x139` | `92x92` | `Assets.gearBlack` (default gear `#0`) |
| `gear_blue` | `208x208` | `139x139` | `92x92` | `Assets.gearBlue` (shop gear `#1`) |
| `gear_fiolet` | `208x208` | `139x139` | `92x92` | `Assets.gearFiolet` (shop gear `#2`) |
| `gear_yellow` | `208x208` | `139x139` | `92x92` | `Assets.gearYellow` (shop gear `#3`) |
| `gear_red` | `208x208` | `139x139` | `92x92` | `Assets.gearRed` (shop gear `#4`) |
| `gear_green` | `208x208` | `139x139` | `92x92` | `Assets.gearGreen` (shop gear `#5`) |
| `gear_grey` | `208x208` | `139x139` | `92x92` | Loaded into `Assets.gearGrey`, **unused in `ShopItem.gears`** |
| `brick_blue` | `32x32` | `21x21` | `14x14` | `Assets.bricks[0]` |
| `brick_fiolet` | `32x32` | `21x21` | `14x14` | `Assets.bricks[1]` |
| `brick_red` | `32x32` | `21x21` | `14x14` | `Assets.bricks[2]` (also used for `bottomBrick`/`leftWall`/`rightWall` & offscreen sprites) |
| `brick_gold` | `32x32` | `21x21` | `14x14` | `Assets.bricks[3]` |
| `brick_green` | `32x32` | `21x21` | `14x14` | `Assets.bricks[4]` (also invisible `scores[0..2]` Box2D sensor texture) |
| `brick` | `32x32` | `21x21` | `14x14` | **Unused** black swatch in atlas (not assigned in `Assets.loadGraphics`) |
| `brick_grey` | `32x32` | `21x21` | `14x14` | **Unused** grey swatch in atlas (not assigned in `Assets.loadGraphics`) |
| `back_white` | `32x32` | `21x21` | `14x14` | `Assets.backWhite` (default background `#0`, also white patches & inverted `blackBack`) |
| `back_grey` | `32x32` | `21x21` | `14x14` | `Assets.backGrey` (shop back `#1`) |
| `back_blue` | `32x32` | `21x21` | `14x14` | `Assets.backBlue` (shop back `#2`) |
| `back_fiolet` | `32x32` | `21x21` | `14x14` | `Assets.backFiolet` (shop back `#3`) |
| `back_blue_dark` | `32x32` | `21x21` | `14x14` | `Assets.backBlueDark` (shop back `#4`) |
| `back_yellow` | `32x32` | `21x21` | `14x14` | `Assets.backYellow` (shop back `#5`) |
| `back_red` | `32x32` | `21x21` | `14x14` | `Assets.backRed` (shop back `#6`) |
| `back_orange` | `32x32` | `21x21` | `14x14` | `Assets.backOrange` (shop back `#7`) |
| `back_green` | `32x32` | `21x21` | `14x14` | `Assets.backGreen` (shop back `#8`) |
| `black_back` | `32x32` | `21x21` | `14x14` | `Assets.blackBack` (screen fade curtain, dialog/pause dimmers, tab selector bar) |

#### Numeric & Currency Glyphs (34 regions)

| Group | Regions | 1080p (px) | 720p (px) | 480p (px) | Usage |
| --- | --- | --- | --- | --- | --- |
| Score / Best Digits | `_0` through `_9` (10) | `133x173` | `89x115` | `59x77` | `Assets.digital[0..9]` (`TextNumber` gameplay & ScoresScreen) |
| Gold Coin Digits & Signs | `b0`–`b9`, `b+`, `b-` (12) | `40x60` | `27x40` | `18x27` | `Assets.bitcoinDigital[0..9]`, `bitcoinPlus`, `bitcoinMinus` |
| Diamond Digits & Signs | `d0`–`d9`, `d+`, `d-` (12) | `40x60` | `27x40` | `18x27` | `Assets.diamondDigital[0..9]`, `diamondPlus`, `diamondMinus` |

#### Menus, Tutorial, HUD & Pause UI (31 regions)

| Region Name | 1080p (px) | 720p (px) | 480p (px) | Mapping / Usage |
| --- | --- | --- | --- | --- |
| `logo` | `676x299` | `451x199` | `300x133` | `Assets.logo` ("AMAZING / ⚙ GEAR") |
| `back_pause` | `32x32` | `21x21` | `14x14` | `Assets.backPause` (loaded; `PauseScreen` uses `Assets.blackBack` at alpha `0.15f`) |
| `pause` | `172x172` | `115x115` | `76x76` | `Assets.buttonPause` (top-left gameplay HUD button) |
| `play` | `421x121` | `281x81` | `187x54` | `Assets.buttonPlay` (Menu, Pause, Shop Play button) |
| `play_big` | `891x144` | `594x96` | `396x64` | `Assets.buttonPlayBig` (ScoresScreen full-width Play button) |
| `home` | `421x121` | `281x81` | `187x54` | `Assets.buttonHome` (Pause & Shop Home button) |
| `home_short` | `320x121` | `213x81` | `142x54` | `Assets.buttonHomeShort` (ScoresScreen compact Home button) |
| `scores` | `421x121` | `281x81` | `187x54` | `Assets.buttonScores` (Menu Scores button) |
| `shop` | `421x121` | `281x81` | `187x54` | `Assets.buttonShop` (Menu Shop button) |
| `leaderboard` | `268x121` | `179x81` | `119x54` | `Assets.buttonLeaderboard` (ScoresScreen Play Games leaderboard button) |
| `share` | `320x121` | `213x81` | `142x54` | `Assets.buttonShare` (ScoresScreen screenshot share button) |
| `rate_en` / `rate_ru` | `422x121` | `281x81` | `188x54` | `Assets.buttonRate` ("RATE" / RU equivalent) |
| `sound_on` / `sound_off` | `99x99` | `66x66` | `44x44` | `Assets.soundOn` / `soundOff` |
| `invert` | `99x99` | `66x66` | `44x44` | `Assets.invert` |
| `score_on` / `score_off` | `99x99` | `66x66` | `44x44` | `Assets.scoreOn` / `scoreOff` |
| `rotate_on` / `rotate_off` | `99x99` | `66x66` | `44x44` | `Assets.rotateOn` / `rotateOff` |
| `music_on` / `music_off` | `99x99` | `66x66` | `44x44` | `Assets.musicOn` / `musicOff` (**loaded, unused in UI**) |
| `warning` | `28x122` | `19x81` | `12x54` | `Assets.warning` (`!` badge on Menu Shop button before first visit) |
| `help1` | `652x309` | `435x206` | `290x137` | `Assets.help1` (dashed jump arc diagram) |
| `help2` | `652x84` | `435x56` | `290x37` | `Assets.help2` ("◀ TAP ▶") |
| `finger` / `finger_left` | `211x217` | `141x145` | `94x96` | `Assets.helpFinger` / `helpFingerLeft` (interactive tutorial pointing hand) |
| `tap` / `tap_left` | `135x118` | `90x79` | `60x52` | `Assets.helpTap` / `helpTapLeft` (tap ripple lines) |
| `medal_none` | `170x170` | `113x113` | `76x76` | `Assets.medals[0]` (score < 10) |
| `medal_bronze` | `170x170` | `113x113` | `76x76` | `Assets.medals[1]` (10 <= score < 20) |
| `medal_silver` | `170x170` | `113x113` | `76x76` | `Assets.medals[2]` (20 <= score < 30) |
| `medal_gold` | `170x170` | `113x113` | `76x76` | `Assets.medals[3]` (score >= 30) |

#### Localized Cards, Tables, Dialogs & Shop Chrome (46 regions)

| Region Name | 1080p (px) | 720p (px) | 480p (px) | Mapping / Notes |
| --- | --- | --- | --- | --- |
| `game_over_en` | `770x104` | `513x69` | `342x46` | `Assets.gameOver` (EN) |
| `game_over_ru` | `838x232` | `559x155` | `372x103` | `Assets.gameOver` (RU) |
| `scores_text_en` | `499x105` | `333x70` | `222x47` | `Assets.scores` (EN) |
| `scores_text_ru` | `818x89` | `545x59` | `364x40` | `Assets.scores` (RU) |
| `best_text_en` | `108x36` | `72x24` | `48x16` | `Assets.best` (EN) |
| `best_text_ru` | `349x46` | `233x31` | `155x20` | `Assets.best` (RU) |
| `scores_table_en` | `770x532` | `513x355` | `342x236` | `Assets.scoresTable` (EN, `data.png` in `1080p`) |
| `scores_table_ru` | `770x532` | `513x355` | `342x236` | `Assets.scoresTable` (RU, `data2.png` in `1080p`) |
| `buy_back` | `770x532` | `513x355` | `342x236` | `Assets.dialogBuyTable` (blank card for `DialogScreen` & `BonusScreen`) |
| `text_buy_en` / `text_buy_ru` | `649x220` / `645x213` | `433x147` / `430x142` | `288x98` / `287x95` | `Assets.dialogBuyText` |
| `btn_yes_en` / `btn_yes_ru` | `369x148` | `246x99` | `164x66` | `Assets.dialogBuyBtnYes` |
| `btn_no_en` / `btn_no_ru` | `369x148` | `246x99` | `164x66` | `Assets.dialogBuyBtnNo` |
| `text_daily_bonus_en` / `ru` | `468x54` / `499x127` | `312x36` / `333x85` | `208x24` / `222x56` | `Assets.bonusText` |
| `btn_get_en` / `btn_get_ru` | `731x118` | `487x79` | `325x52` | `Assets.bonusBtn` |
| `shop_text_en` / `shop_text_ru` | `351x110` / `646x90` | `234x73` / `431x60` | `156x49` / `287x40` | `Assets.shopText` |
| `shop_bg_top` | `897x108` | `598x72` | `399x48` | `Assets.shopTableTop` |
| `shop_bg_bottom` | `897x108` | `598x72` | `399x48` | `Assets.shopTableBottomCenter` |
| `shop_bg_bottom_left` | `3x925` | `2x617` | `1x411` | `Assets.shopTableBottomLeft` |
| `shop_bg_bottom_right` | `3x925` | `2x617` | `1x411` | `Assets.shopTableBottomRight` |
| `shop_scroll_button` | `303x87` | `202x58` | `135x39` | `Assets.shopScrollButton` |
| `shop_tab_gear` | `73x73` | `49x49` | `32x32` | `Assets.shopTabGear` |
| `shop_tab_brick` | `144x70` | `96x47` | `64x31` | `Assets.shopTabBack` |
| `shop_tab_shop` | `285x88` | `190x59` | `127x39` | `Assets.shopTabShop` |
| `shop_item_back` | `310x310` | `207x207` | `138x138` | `Assets.shopItemBack` |
| `shop_item_lock` | `310x310` | `207x207` | `138x138` | `Assets.shopItemLock` |
| `shop_item_select` | `310x310` | `207x207` | `138x138` | `Assets.shopItemSelect` (white checkmark overlay) |
| `itemshop0_en`–`5_en` (6) | `878x150` each | `585x100` each | `390x67` each | `Assets.tab3item[0..5]` (EN) |
| `itemshop0_ru`–`5_ru` (6) | `878x150` each | `585x100` each | `390x67` each | `Assets.tab3item[0..5]` (RU) |

**Region note:** `Assets.loadGraphics` calls `textureAtlas.findRegion("help")` (`Assets.help`), which returns `null` because the `help` region is not present in any `.atlas` (replaced by `help1` + `help2`), and `Assets.shopTable` is never initialized in `loadGraphics`.

---

## 4. Audio Assets (`assets/audio/`)

All four bundled audio files are **Ogg Vorbis** SFX clips loaded into `com.badlogic.gdx.audio.Sound` by `Sounds.loadSounds()` [`ev_30ae7fb5...`]. No background music track is bundled (even though `Sounds.loadSounds` reserves `.mp3` fallback on iOS and `Preference.muteMusic()` exists).

| Asset Path | Size (Bytes) | Channels | Sample Rate | Samples | Duration | Trigger Site |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| `assets/audio/jump.ogg` | `17,776` | `2` (Stereo) | `44,100` Hz | `20,835` | `0.472` s | Left/right jump impulse (`GameScreen.touch`, `GameScreen.step`) |
| `assets/audio/brick.ogg` | `9,974` | `1` (Mono) | `44,100` Hz | `8,836` | `0.200` s | Collision with brick/square hazard (`BaseGameScreen.beginContact`) |
| `assets/audio/score.ogg` | `71,632` | `2` (Stereo) | `44,100` Hz | `149,135` | `3.382` s | Crossing a gate sensor (`GameScreen.scoreUp`) |
| `assets/audio/button.ogg` | `5,324` | `2` (Stereo) | `48,000` Hz | `5,209` | `0.109` s | Release inside button bounds (`ButtonListener.touchUp`) |

---

## 5. Fonts & Bitmap Font Files

* **Bundled font in classpath:** `com/badlogic/gdx/utils/arial-15.fnt` + `com/badlogic/gdx/utils/arial-15.png` (`256x128`, `21,814` B) — stock libGDX default `BitmapFont` (`Arial`, `size=-15`, `lineHeight=18`, `base=14`, `167` glyph entries, `scaleW=256`, `scaleH=512` declared in header).
* **Custom app rendering:** Not used by the app UI. All text labels are pre-rasterized inside atlas PNGs, and dynamic numbers use `TextNumber` bitmap digit sprites (`_0`–`_9`, `b0`–`b9`, `d0`–`d9`).

---

## 6. Android Resources (`res/`) & Rebuild Reuse Guidance

* **App-authored drawables:** Only the launcher icon (`icon.png`, white rounded card containing a black 12-tooth ring gear) across five densities:
  * `res/drawable-mdpi-v4/icon.png` (`48x48`, `1,418` B)
  * `res/drawable-hdpi-v4/icon.png` (`72x72`, `2,808` B)
  * `res/drawable-xhdpi-v4/icon.png` (`96x96`, `4,824` B)
  * `res/drawable-xxhdpi-v4/icon.png` (`144x144`, `15,617` B)
  * `res/drawable-xxxhdpi-v4/icon.png` (`192x192`, `18,933` B)
* **App-authored XML:** `res/xml/tracker.xml` (Google Analytics configuration) and app strings inside `res/values/strings.xml` + `res/values-ru/strings.xml` [`ev_b92c94d3...`, `ev_e366f8fa...`].
* **Third-party SDK resources (not app assets; recreate via dependency packages if desired):** `common_signin_btn_*`, `ic_plusone_*`, `powered_by_google_*` (Google Play Services), `com_facebook_*`, `messenger_*` (Facebook SDK / Messenger), `res/raw/gtm_analytics`.
* **Re-creation recommendation:** In an independent clean-room rebuild, replace all rasterized text PNGs (`rate_en`, `btn_get_en`, `scores_table_*`, `text_buy_*`, `itemshop*`, etc.) and numeric sprite sheets with dynamic localized text + vector/procedural shapes or newly authored artwork matching the design-system palette and geometry.
