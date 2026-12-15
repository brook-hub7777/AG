# Data Models, Local Storage & External API Contracts (`com.venvear.amazinggear` v2.0.0)

> **Evidence basis:** REA JADX decompilation of `DataBaseHelper`, `DaoMaster`, `GearDao`, `BackDao`, `GearSettingsDao`, `Preference`, `PurchaseEnum`, `ToastEnum`, `ShopItem`, `MainActivity`, `CheckoutApplication`, `SkuManager`, `SkuUi`, `ScreenshotFactory`, plus direct DEX inspection [`steps/272/output.txt`, `steps/291/output.txt`, `steps/388/output.txt`, `task-579`] and decoded `tracker.xml` (`inspect_tracker_safe.mjs`).
> **Security redaction note:** Hardcoded AdMob unit IDs, Google Analytics tracking ID, Google Play Billing RSA public key / key-obfuscation helpers (`CheckoutApplication`), Google Play Games App/Achievement/Leaderboard IDs, and Facebook App ID are intentionally omitted or replaced with `<REDACTED_*>` placeholders.

---

## 1. SQLite Database Schema (`greenDAO`, DB `"amazing-gear"`)

Managed by `DataBaseHelper` [`dbhelper.DataBaseHelper.java`] via generated greenDAO `DaoMaster` (`SCHEMA_VERSION = 1`, verified in `classes.dex`) and `DaoSession`. Seeded automatically on first launch in `MainActivity.onCreate` [`ev_3dcd99e5...`].

### 1.1 Table `'GEAR'` (`GearDao` [`ev_d5490084...`])

| Column | SQLite Type | Java Property (`Gear`) | Initial Seed Logic (`MainActivity.onCreate`) |
| --- | --- | --- | --- |
| `_id` | `INTEGER PRIMARY KEY` | `Long id` | `0L..5L` |
| `INDEX` | `INTEGER` | `Integer index` | `0..5` |
| `PRICE` | `INTEGER` | `Integer price` | From `ShopItem.gears[i].price` |
| `DIAMOND` | `INTEGER` (bool `0/1`) | `Boolean diamond` | From `ShopItem.gears[i].isDiamond` |
| `EXISTS` | `INTEGER` (bool `0/1`) | `Boolean exists` | `true` for `i == 0` (`gearBlack`), `false` otherwise |

### 1.2 Table `'BACK'` (`BackDao` [`ev_89ad4c69...`])

| Column | SQLite Type | Java Property (`Back`) | Initial Seed Logic (`MainActivity.onCreate`) |
| --- | --- | --- | --- |
| `_id` | `INTEGER PRIMARY KEY` | `Long id` | `0L..8L` |
| `INDEX` | `INTEGER` | `Integer index` | `0..8` |
| `PRICE` | `INTEGER` | `Integer price` | From `ShopItem.backs[i].price` |
| `DIAMOND` | `INTEGER` (bool `0/1`) | `Boolean diamond` | From `ShopItem.backs[i].isDiamond` |
| `EXISTS` | `INTEGER` (bool `0/1`) | `Boolean exists` | `true` for `i == 0` (`backWhite`), `false` otherwise |

### 1.3 Table `'GEAR_SETTINGS'` (`GearSettingsDao` [`ev_abb3fd8e...`])

Single-row table (`gearSettingsList.get(0)`) storing economy balances, equipped skin indices, ad state, and daily bonus cadence:

| Column | SQLite Type | Java Property | First-Launch Seed | Mutation Sites |
| --- | --- | --- | --- | --- |
| `_id` | `INTEGER PRIMARY KEY` | `Long id` | Auto (`null` -> `1`) | — |
| `ADS` | `INTEGER` (bool `0/1`) | `Boolean ads` | `true` | Set to `false` on any IAP (`MainActivity.successPurchase`) [`ev_4c9f0003...`] |
| `LAST` | `INTEGER` (epoch ms) | `Long last` | `now` (`System.currentTimeMillis()`) | Updated to `now` when Daily Bonus is claimed (`MainActivity.getBonus`) [`ev_2d076f6e...`] |
| `BONUS` | `INTEGER` (bool `0/1`) | `Boolean bonus` | `true` | Set `true` in `onCreate` when `!bonus && now - last > 86,400,000 ms`; cleared to `false` on claim |
| `BONUSCOUNT` | `INTEGER` | `Integer bonuscount` | `1` | Incremented `+1` each time `bonus` flips back to `true` after 24h; reward = `bonuscount * 25` gold coins [`MenuScreen.<init>`] |
| `BITCOIN` | `INTEGER` | `Integer bitcoin` | `0` | Incremented/decremented by `changeMoney(bitcoin, 0)` (gameplay end `+score`, FB post `+1000`, shop spend/exchange, daily bonus, IAPs) |
| `DIAMOND` | `INTEGER` | `Integer diamond` | `0` | Incremented/decremented by `changeMoney(0, diamond)` (shop spend/exchange, IAPs) |
| `GAMES` | `INTEGER` | `Integer games` | `0` | Seeded `0`; unused thereafter (gameplay count uses `Preference.countPlayGame`) |
| `GEAR` | `INTEGER` | `Integer gear` | `0` | Active gear index (`0..5`) via `MainActivity.changeGear` [`ev_9eb7763a...`] |
| `BRICK` | `INTEGER` | `Integer brick` | `0` | Active background index (`0..8`) via `MainActivity.changeBrick` [`ev_a2cc158d...`] |

---

## 2. Shop Catalog & Pricing Constants (`ShopItem` & `ShopScreen`)

Verified from `ShopItem.<clinit>` DEX disassembly [`steps/272/output.txt` lines 47–149] and `ShopScreen.clickShopItem` [`screen.shop.ShopScreen.java.txt`]:

### 2.1 Gears (`ShopItem.gears[0..5]`)

| Index | Atlas Region | Currency | Price | Default State |
| ---: | --- | --- | ---: | --- |
| `0` | `gear_black` | Gold | `0` | Unlocked & Equipped |
| `1` | `gear_blue` | Gold | `1,000` | Locked |
| `2` | `gear_fiolet` | Gold | `10,000` | Locked |
| `3` | `gear_yellow` | Gold | `15,000` | Locked |
| `4` | `gear_red` | Diamond | `2` | Locked |
| `5` | `gear_green` | Diamond | `4` | Locked |

### 2.2 Backgrounds (`ShopItem.backs[0..8]`)

| Index | Atlas Region | Currency | Price | Default State |
| ---: | --- | --- | ---: | --- |
| `0` | `back_white` | Gold | `0` | Unlocked & Equipped |
| `1` | `back_grey` | Gold | `1,000` | Locked |
| `2` | `back_blue` | Gold | `5,000` | Locked |
| `3` | `back_fiolet` | Gold | `10,000` | Locked |
| `4` | `back_blue_dark` | Gold | `15,000` | Locked |
| `5` | `back_yellow` | Gold | `20,000` | Locked |
| `6` | `back_red` | Gold | `30,000` | Locked |
| `7` | `back_orange` | Diamond | `2` | Locked |
| `8` | `back_green` | Diamond | `4` | Locked |

### 2.3 Tab 3 Special Offers & IAP SKUs

| Row (`i`) | Offer Type | Cost | Reward | Extra Effect | Backing Handler |
| ---: | --- | --- | --- | --- | --- |
| `0` | Facebook Post | Free (one-time) | `+1,000` Gold | Sets `Preference.alreadyPostFB(true)` | `ShopScreen.clickShopItem(0)` -> `postFB()` |
| `1` | Coin Pack Exchange | `12` Diamonds | `+10,000` Gold | Local DB update | `ShopScreen.clickShopItem(1)` |
| `2` | Diamond Pack Exchange | `12,000` Gold | `+10` Diamonds | Local DB update | `ShopScreen.clickShopItem(2)` |
| `3` | Play Billing (`gold1` / `ONE_DOLLAR`) | Play Store Tier 1 (`$0.99` in art) | `+10,000` Gold, `+1` 💎 | `GearSettings.ads = false` (removes ads) | `SkuManager.purchase(ONE_DOLLAR)` |
| `4` | Play Billing (`gold2` / `TWO_DOLLARS`) | Play Store Tier 2 (`$1.99` in art) | `+20,000` Gold, `+5` 💎 | `GearSettings.ads = false` (removes ads) | `SkuManager.purchase(TWO_DOLLARS)` |
| `5` | Play Billing (`gold5` / `FIVE_DOLLARS`) | Play Store Tier 3 (`$4.99` in art) | `+200,000` Gold, `+20` 💎 | `GearSettings.ads = false` (removes ads) | `SkuManager.purchase(FIVE_DOLLARS)` |

---

## 3. SharedPreferences Schema (`Preference`, `"amazinggear"`)

Stored via libGDX `Gdx.app.getPreferences("amazinggear")` (backed by Android `SharedPreferences` `amazinggear.xml` [`steps/272/output.txt` lines 7–14]):

| Key | Type | Default | Written By / Notes |
| --- | --- | --- | --- |
| `firstlaunch` | `boolean` | `true` | `setFirstLaunch(false)` on tutorial completion (`GameScreen.step`) |
| `bestScore` | `int` | `0` | `Preference.newScore(score)` when `score > bestScore` |
| `countPlayGame` | `int` | `0` | Incremented `+1` on every `Preference.newScore(score)` |
| `invertColor` | `boolean` | `false` | Toggled on `MenuScreen.invertColors` tap |
| `muteSounds` | `boolean` | `false` | Toggled on `MenuScreen.sound` tap |
| `muteMusic` | `boolean` | `false` | Exposed in `Preference`; unused by UI/audio |
| `rotate` | `boolean` | `true` | Toggled on `MenuScreen.rotate` tap |
| `scoreOn` | `boolean` | `true` | Toggled on `MenuScreen.score` tap |
| `warningShop` | `boolean` | `true` | Cleared to `false` on first Menu Shop button click |
| `alreadyPostFB` | `boolean` | `false` | Set `true` in `ShopScreen.postFBDone()` after FB post ID received |
| `showInter` | `int` | `0` | Frequency divisor for Game Over interstitials (`countGame % showInter == 0`); never written in code |
| `banner` / `inters` | `String` | `null` | Legacy/unused getters & setters; fallback in `showInterstisial(false)` if `interstitialAd == null` |
| `subminScore_<score>` | `boolean` | `false` | Set `true` after `Games.Leaderboards.submitScoreImmediate` returns status `0` |
| `unlockMedal_<BRONZE\|SILVER\|GOLD>` | `boolean` | `false` | Set `true` after `Games.Achievements.unlockImmediate` returns status `0` |
| `unlockCountGame_<count>` | `boolean` | `false` | Set `true` after unlocking Play Games count milestone (`1, 50, 100, 250, 500, 1000, 1500, 2000`) |

---

## 4. Filesystem & External Storage Usage

* **Screenshots (`ScreenshotFactory` [`util.ScreenshotFactory.java.txt`]):**
  * Uses `WRITE_EXTERNAL_STORAGE` (manifest) and `Gdx.files.external(".AmazingGear/screenshot" + counter + ".png")`.
  * Captures framebuffer pixels with Y-flip (`ScreenUtils.getFrameBufferPixmap`), finds first non-existent index `0, 1, ...`, writes PNG via `PixmapIO.writePNG`, and shares via Android `ACTION_SEND` `file:///` URI [`ev_1dbb736c...`]. *(Note: Android 7.0+ `FileUriExposedException` applies to `file:///` sharing when targeting SDK 24+; legacy APK targets SDK 22.)*

---

## 5. External SDKs, Network Endpoints & Platform Interfaces

No custom REST/GraphQL backend server exists. All network traffic occurs strictly through third-party SDKs and Play Store / Share intents:

| Integration | SDK / Class | Public Interface / Configuration | Observed Endpoints / Intents |
| --- | --- | --- | --- |
| **In-App Billing** | `org.solovyev.android.checkout` (`CheckoutApplication`, `SkuManager`, `SkuUi`) | `ProductTypes.IN_APP` (`PurchaseEnum`: `gold1`, `gold2`, `gold5`). Loads inventory on create, auto-consumes any unconsumed `PURCHASED` tokens on load and right after `PurchaseListener.onSuccess` (or `response == 7` `ITEM_ALREADY_OWNED`), then unlocks coins + diamonds + disables ads permanently (`GearSettings.ads = false`). | Google Play Billing Service (`com.android.vending.BILLING` AIDL) |
| **Ads** | Google Play Services Ads (`AdView`, `InterstitialAd`) | `AdSize.SMART_BANNER` bottom overlay + full-screen `InterstitialAd`; suppressed permanently once `GearSettings.ads == false`. Ad Unit IDs redacted (`MainActivity.initAds`). | Google AdMob ad servers (SDK internal) |
| **Analytics** | Google Analytics v4 (`GoogleAnalytics`, `tracker.xml`) | `ga_dispatchPeriod=60s`, `ga_sessionTimeout=300s`, `ga_autoActivityTracking=true`, `ga_reportUncaughtExceptions=true`; Screen `"MainActivity"` (release only); Events: `("Game", "leaderboard", "click")`, `("Game", "rate", "goToMarket" \| "goToSite?")`, `("Game", "share", "score: N")`, `("Game", "submitScore", "score: N")`, `("Game", "unlockMedal", "Medal: X")`, `("Ads", "interstisial", "onAdClosed" \| "onAdLeftApplication")`. | `https://ssl.google-analytics.com/collect` / `http://www.google-analytics.com/collect` [`steps/291`] |
| **Leaderboards & Achievements** | Google Play Games + Drive (`GoogleApiClient` w/ `Games.API`, `Drive.API`, `RC_SIGN_IN = 9001`) | Initialized only when `!Logger.DEBUG`. Connects in `onStart()`, disconnects in `onStop()`. Submits `score > 0`, shows `Games.Leaderboards.getLeaderboardIntent`, unlocks 3 medal achievements & 8 count achievements (`1, 50, 100, 250, 500, 1000, 1500, 2000`; strings also declare unused `3, 10, 25`). | Google Play Games Services |
| **Facebook Sharing & Events** | Facebook Android SDK 4.x (`FacebookSdk`, `ShareDialog`, `AppEventsLogger`) | `ShareLinkContent` with `R.string.fb_text` & `R.string.fb_link` (`https://play.google.com/store/apps/details?id=com.venvear.amazinggear`). Grants `1,000` gold only if `Sharer.Result.getPostId()` is non-empty. Tracks `activateApp` / `deactivateApp` lifecycle. | `https://graph.%s` / Facebook native/web Share dialog [`steps/291`] |
| **Store Rating & OS Share** | `MainActivity.rate()` / `share()` | `Intent.ACTION_VIEW` to `market://details?id=com.venvear.amazinggear` with fallback to `http://play.google.com/store/apps/details?id=com.venvear.amazinggear`; `Intent.ACTION_SEND` (`image/*`) chooser with localized `share_text` + screenshot PNG. | Google Play Store / Android Chooser |
