# Design System Specification (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA JADX decompilation of `Values`, `Assets`, `AmazingGearGame.create` [`ev_ccd08a7f...`], `BaseGameScreen`, `BaseScreen`, direct DEX bytecode inspection [`steps/272/output.txt`, `dump_ag_and_values.mjs`], and exact RGBA histogram sampling (`task-353`, `sample_game_colors.mjs`) + visual inspection (`ui_sprites_sheet.png`, `tab3_labeled.png`).

---

## 1. Visual Aesthetic & Theme Architecture

Amazing Gear uses a **flat geometric minimalism** aesthetic: sharp solid/pastel canvases, thin `1–2px` charcoal card outlines with light grey drop shadows, solid pill CTAs without borders, monospaced condensed geometric numerals, and high-contrast monochrome ink for primary UI text.

### Color Inversion Dark Theme (GLSL Post-Process Shader)

Toggling the **Invert Colors** setting on `MenuScreen` swaps the visual theme globally via two coordinated mechanisms [`ev_3e694d42...`, `ev_345a1d02...`, `ev_47ada6b8...`]:

1. **Fragment Shader on shared `SpriteBatch` (`AmazingGearGame.create`)** [`ev_ccd08a7f...`]:
   ```glsl
   // Fragment shader when invertColor == true:
   texColor = texture2D(u_texture, vTexCoord);
   texColor.rgb = 1.0 - texColor.rgb;
   gl_FragColor = texColor * vColor;
   ```
   *(Alpha channel `texColor.a` is preserved; every RGB pixel drawn by libGDX Scene2D is mathematically inverted: `#FFFFFF` becomes `#000000`, `#000000` becomes `#FFFFFF`, etc. Native Android `AdView` and `Toast` overlays are NOT inverted.)*
2. **Transition Curtain Swap (`BaseScreen.changeColors(boolean invert)`)**:
   * Normal mode (`invert=false`): `blackBack` uses `Assets.blackBack` (`#000000`) -> renders `#000000` curtain.
   * Inverted mode (`invert=true`): `blackBack` swaps texture to `Assets.backWhite` (`#FFFFFF`), so the `1.0 - rgb` shader outputs `#000000` black screen fades instead of blinding white flashes.

---

## 2. Color Palette (Sampled RGBA from `1080p` Master Atlas)

### 2.1 Core UI Surfaces & Chrome

| Token Role | Sprite(s) | Normal Mode Hex | Inverted Shader Hex (`1 - RGB`) | Usage |
| --- | --- | --- | --- | --- |
| Primary Canvas | `back_white`, `scores_table_*`, `buy_back`, `shop_bg_*`, `shop_item_back` | `#FFFFFF` | `#000000` | Screen backdrops, cards, panels, shop tiles |
| Primary Ink / Frame | `logo` (top), `game_over_*`, `text_buy_*`, `text_daily_bonus_*`, `_0.._9`, `black_back` | `#000000` | `#FFFFFF` | Display titles, score numerals, card borders, tab indicator bar |
| Secondary Charcoal Ink | `logo` (`GEAR`), `scores_text_*` | `#202020` | `#DFDFDF` | Sub-wordmark `"GEAR"`, `"SCORES"` header |
| Card Border / Inner Stroke | `shop_bg_bottom_left` / `right`, `shop_bg_top`, `shop_bg_bottom`, `scores_table_en` | `#161616` / `#191919` | `#E9E9E9` / `#E6E6E6` | Outer 1–2px container outlines |
| Card Drop Shadow | `shop_bg_*`, `shop_item_back`, `scores_table_en` | `#989898`–`#D2D2D2` (with `@44–73%` AA) | `#676767`–`#2D2D2D` | Subtle bottom/side panel elevation |
| Modal / Lock Dimmer | `black_back` (with `Actions.alpha`), `shop_item_lock` | `#000000` @ `15%` (`Pause`/`Bonus`), `25%` (`Dialog`), `30%` (`shop_item_lock`) | `#FFFFFF` @ same alpha | Translucent scrims |
| Warning / Alert Accent | `warning`, `sound_on`..`rotate_on` rings/slashes | `#FF0000` (`warning`), `#DD3A24` (settings) | `#00FFFF` / `#22C5DB` | Shop `!` badge, settings icon outlines & muted slashes |
| Tutorial Accents | `help1`, `help2` | `#AAAAAA` (arcs), `#FE4445` (triangles) | `#555555`, `#01BBBA` | Jump arc guides & `"◀ TAP ▶"` directional cues |

### 2.2 Action Buttons & Currency Palette

| Button / Currency | Sprite(s) | Normal Fill Hex | Text / Icon Hex | Inverted Hex | Usage |
| --- | --- | --- | --- | --- | --- |
| Primary Play CTA | `play` / `play_big` | `#93CB65` / `#94CA63` | `#FFFFFF` | `#6C349A` / `#6B359C` | Menu Play, Pause Resume, Shop Play, Scores Big Play |
| Daily Bonus Claim CTA | `btn_get_*` | `#94CA63` | `#FFFFFF` | `#6B359C` | `BonusScreen` `"GET"` button |
| Rate CTA | `rate_*` | `#EB5D49` | `#FFFFFF` | `#14A2B6` | Menu `"RATE"` button |
| Scores / Home CTA | `scores`, `home`, `home_short` | `#80A3FB` | `#FFFFFF` | `#7F5C04` | Menu Scores, Pause/Shop/Scores Home |
| Shop CTA | `shop` | `#A26EBC` | `#FFFFFF` | `#5D9143` | Menu Shop |
| Leaderboard CTA | `leaderboard` | `#985EB5` | `#FFFFFF` | `#67A14A` | `ScoresScreen` Play Games Leaderboard |
| Share CTA | `share` | `#73CBEF` | `#FFFFFF` | `#8C3410` | `ScoresScreen` Screenshot Share |
| Dialog Confirm / Cancel | `btn_yes_*`, `btn_no_*` | `#FFFFFF` | `#000000` (outline `#000000`) | `#000000` / `#FFFFFF` | `DialogScreen` YES / NO pills |
| Gold Coin Currency | `b0..b9`, `b+`, `b-` | `#FECA3A` | — | `#0135C5` | Gold ("bitcoin") coin counters & prices |
| Diamond Currency | `d0..d9`, `d+`, `d-` | `#00A0DF` | — | `#FF5F20` | Diamond gem counters & prices |
| Medals | `medal_bronze` / `silver` / `gold` | `#CD7F32` / `#C0C0C0` / `#FFD700` | `#FFFFFF` (none) | Inverted RGB | Score tier roundels (`10+`, `20+`, `30+`) |

### 2.3 Gameplay Skins & Obstacle Color Cycles

* **Playable Gears (`ShopItem.gears[0..5]` + unused `gear_grey`):**
  * `#0` Black (`gear_black`, free): `#000000`
  * `#1` Blue (`gear_blue`, 1,000g): `#3A86F7`
  * `#2` Fiolet (`gear_fiolet`, 10,000g): `#9915DE`
  * `#3` Yellow (`gear_yellow`, 15,000g): `#F9FB1B`
  * `#4` Red (`gear_red`, 2💎): `#CD0B0B`
  * `#5` Green (`gear_green`, 4💎): `#5ADB14`
  * *(Unused in shop)* `gear_grey`: `#7F7F7F`
* **Playable Backgrounds (`ShopItem.backs[0..8]`):**
  * `#0` White (`back_white`, free): `#FFFFFF`
  * `#1` Grey (`back_grey`, 1,000g): `#B2B2B2`
  * `#2` Blue (`back_blue`, 5,000g): `#B2FFFC`
  * `#3` Fiolet (`back_fiolet`, 10,000g): `#F0B2FF`
  * `#4` Blue Dark (`back_blue_dark`, 15,000g): `#B2BBFF`
  * `#5` Yellow (`back_yellow`, 20,000g): `#FFFCB2`
  * `#6` Red (`back_red`, 30,000g): `#FFB2B2`
  * `#7` Orange (`back_orange`, 2💎): `#FFD4B2`
  * `#8` Green (`back_green`, 4💎): `#BCF7C3`
* **Obstacle Brick Cycle (`Assets.bricks[0..4]`, changes every 4 points via `((score + 2) % 20) / 4`):**
  * `[0]` `brick_blue`: `#6FA6FF`
  * `[1]` `brick_fiolet`: `#AA5EB9`
  * `[2]` `brick_red`: `#FF5D3F`
  * `[3]` `brick_gold`: `#CEC100`
  * `[4]` `brick_green`: `#31CC7C`
  * *(Unused in `Assets.bricks`)* `brick`: `#000000`, `brick_grey`: `#919191`

---

## 3. Typography & Numeric Glyphs

The application does **not** render runtime TrueType/FreeType text inside its OpenGL screens (`arial-15.fnt` bundled inside the libGDX dependency JAR is unused by app classes). Instead:

* **Static Headings & Labels:** Pre-rasterized into localized PNG atlas regions (`*_en`, `*_ru`) using a bold, condensed, square-shouldered geometric grotesk typeface for uppercase headings (`GAME OVER`, `SCORES`, `SHOP`, `RATE`, `GET`, `YES`, `NO`) and heavy geometric grotesk for body/offer copy (`Do you want to buy it?`, `itemshop0..5`).
* **Dynamic Numeric Displays (`TextNumber`):** Rendered from monospaced pre-rasterized digit sprites:
  * Score digits (`_0`–`_9`): `133x173` px at `1080p` (`0.7688` aspect), drawn at `2.0 x 2.6` world units (gameplay & Scores table) or `4.23 x 5.5` (`TEXT_BEST`), default tracking `betweens = 1.1f` (`stepX = width * 1.1f`).
  * Currency digits (`b0`–`b9`/`+/-`, `d0`–`d9`/`+/-`): `40x60` px at `1080p` (`2:3` aspect), drawn at `1.4 x 2.1` (`TEXT_MONEY_IN_SCORES`, `betweens = 1.2f` in `BaseMoneyScreen`), `1.6 x 2.4` (`TEXT_MONEY_IN_BONUS`), and `1.2 x 1.8` (`TEXT_MONEY_IN_ITEM`).
* **Native System Text:** Android `Toast` (`already_facebook`, `need_more_money`) uses standard platform system sans-serif.

---

## 4. Coordinate System, Normalized Sizing & Spacing (`Values`)

All layout metrics live in `Values` (`steps/272/output.txt`, `dump_ag_and_values.mjs`) on a normalized portrait canvas of **fixed height `64.28f`** (`WIDTH = (w / h) * 64.28f`; `38.57f` reference):

| Token / Constant | World Units (`w x h` or scalar) | Exact Derivation / Role |
| --- | --- | --- |
| `HEIGHT` / `WIDTH` (default) | `64.28f` / `38.57f` | Virtual stage height / width (`3:5` baseline) |
| `GEAR` / `GEAR` radius | `3.0f` diameter (`r = 1.5f`) | Player gear & tutorial ghost gears |
| `BRICK_HEIGHT` / `BRICK_SCORE_WIDTH` / `BRICK_QUAD` | `3.931f` / `13.0f` / `2.62f` | Gate bar thickness / passable gap width / mini floating square size |
| `BRICK_DISTANCE` / `BRICK_POS_MIN` | `35.9999f` / `4.7172f` | Vertical gap between bar rows (`34.0344 + 3.931/2`) / min visible wall protrusion (`3.931 * 1.2`) |
| `LOGO` | `24.146 x 10.68` | Main menu title lockup |
| `BTN_HOME` | `15.035 x 4.321` | Menu primary grid (`1.5` horizontal gap, `4.0` vertical gap), Pause & Shop buttons (`3.0` center gap) |
| `SETTINGS` | `3.5356 x 3.5356` | Circular toggle icons (`2.0` horizontal spacing between icons) |
| `BTN_PAUSE` | `6.2 x 6.2` | Top-left gameplay pause hitbox (`pause` graphic) |
| `SCORES_TABLE` / `DIALOG_BUY_TABLE` | `27.5 x 19.0` / `27.499 x 18.999` | Centered modal / summary cards |
| `MEDAL` | `6.07 x 6.07` | Medal badge inside `ScoresScreen` card |
| `BTN_BELOW_TABLE2` / `BTN_LEADERBOARD` / `BTN_BIG_PLAY` | `10.2852 x 3.8889` / `8.6139 x 3.8889` / `31.82 x 5.143` | Scores screen secondary action row (`1.5` gaps) & big Play CTA (`5.0` below action row) |
| `SHOP_TABLE` / `SHOP_ITEMS_SIZE` | `32.03 x 40.74` / `32.03 x 36.74` | Shop container & inner item viewport (`40.74 - 2.0 top - 2.0 bottom`) |
| `SHOP_ITEM` / `SHOP_ITEM_GEAR` | `10.176 x 10.176` / `7.1232 x 7.1232` | Shop square cell & inner 70% preview graphic |
| `SHOP_ITEM_POSITION_X` | `0.751f` | Left inset: `(32.03 - 3 * 10.176) / 2` |
| `SHOP_ITEM_POSITION_Y` | `25.814f` | Top row Y inside `ScrollGroup`: `36.74 - 0.75 - 10.176` |
| `SHOP_ITEM_TAB3` / `SHOP_ITEM_PADDING` / `SHOP_ITEM_POSITION_Y_TAB3` | `31.05 x 5.0` / `0.96286f` / `30.77714f` | Tab 3 row size (`32.03 - 2 * 0.49` ≈ `31.05`), uniform vertical/left gutter `(36.74 - 6 * 5.0) / 7`, first row Y |
| `SHOP_TAB` / `SHOP_TAB_SELECTOR` | `10.676 x 2.0` / `10.676 x 0.3` | Tab segment hitbox (`32.03 / 3`) & black bottom active bar |
| `DIALOG_BUY_BTN` / `BONUS_BTN` | `12.0 x 4.8` / `26.106 x 4.214` | `DialogScreen` YES/NO pills (`1.0` card inset) & `BonusScreen` GET pill (`0.9` bottom inset) |

### Localized Dimension Overrides (`russian == true`)

When `getString(R.string.locale)` equals `"RU"` (case-insensitive) [`steps/177/output.txt`]:
* `GAME_OVER`: `27.499 x 3.7141` -> `29.927 x 8.285` (2-line Russian `"ИГРА ОКОНЧЕНА"`)
* `SCORES`: `17.82 x 3.7141` -> `29.213 x 3.2141`
* `SHOP_TEXT`: `12.535 x 3.923` -> `23.07 x 3.2141`
* `BEST`: `3.857 x 1.286` -> `12.464 x 1.64` (plus `+1.9f, -0.1f` position tweak in `ScoresScreen`)
* `BONUS_TEXT`: `16.714 x 1.9285` -> `17.82 x 4.535`

---

## 5. Elevation, Borders & Micro-Motion Standards

* **Card Elevation:** Flat 2D rasterized card chrome (`#FFFFFF` interior, `1–2px` `#161616`/`#191919` outline, subtle grey bottom/edge drop-shadow strip; zero real-time Android `elevation` or blur shadows).
* **Button Press Feedback (`ButtonListener`):** Scale down to `0.90f` over `0.05s` while hovered/pressed; spring back to `1.00f` over `0.05s` on exit or release (`ScrollGroup` uses `0.98f` instant scale; `ScrollTab3` uses `(0.985f, 0.96f)` instant scale).
* **Badge Idle Motion (`MenuScreen` warning `!`):** Infinite loop: `moveBy(0, +1.0, 0.3s)` followed by `moveBy(0, -1.0, 1.0s, Interpolation.BounceOut(3))` [`ev_c4c23d57...`].
* **Floating Currency Delta (`BaseMoneyScreen`):** Pause `0.1s`, float downward `-4.0f` over `2.0s`, fading `alpha 1.0 -> 0.0` during final `0.7s` (`delay 1.3s`) before actor removal [`ev_f717a3fb...`].
