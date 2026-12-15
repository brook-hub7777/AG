# Amazing Gear (`com.venvear.amazinggear` v2.0.0) — Reverse Engineering Technical Specification

> **Target APK:** `C:\Users\HP\Downloads\Amazing+Gear_2.0.0_APKPure.apk` (`7,007,725` B, `sha256: 5a5289279c1ea75ae42fe42de68f98ca3b167f63887c9fbe3ae260f41525ea4a`)  
> **Primary REA Evidence:** Archive [`ev_e9d3e449...`], Android graph [`ev_2db991ff...`], Extraction [`ev_8207816f...`], Package/Manifest [`ev_374769eb...`, `ev_b304e44a...`], Resources EN/RU [`ev_b92c94d3...`, `ev_e366f8fa...`], 47 class inspections + 270+ JADX method decompilations.  
> **Note:** No ADB or Android emulator exists on the host, so all specifications derive strictly from verified static DEX/JADX analysis, decoded XML/resources, Box2D/libGDX assets, and sampled RGBA sprite measurements.

---

## 1. Executive Summary & Tech Stack

**Amazing Gear** is a portrait arcade physics jumper game built with **libGDX** + **Box2D** (Java gameplay loop + native 32-bit JNI physics) wrapped inside a thin Android `MainActivity` host:

| Layer | Observed Technology | Package / Artifact Proof |
| --- | --- | --- |
| **Game Engine & UI** | libGDX (`ApplicationListener`, `Game`, Scene2D `Stage`/`Actor`/`Actions`) | `com.badlogic.gdx.*` (`616` classes), `libgdx.so`, portrait `ScalingViewport` |
| **2D Physics** | Box2D rigid-body & sensor contacts | `com.badlogic.gdx.physics.box2d.*`, `libgdx-box2d.so` |
| **Local SQLite ORM** | greenDAO (`DaoMaster`, `DaoSession`) | `de.greenrobot.dao.*` (`33` classes), DB `"amazing-gear"` |
| **Preferences** | libGDX `Preferences` -> Android `SharedPreferences` | `"amazinggear"` (`Preference.java`) |
| **In-App Billing** | Android Checkout (`org.solovyev.android.checkout` v1/v2) | `51` classes, `CheckoutApplication`, `SkuManager`, SKUs `gold1`/`gold2`/`gold5` |
| **Play Services & Ads** | Google Play Services `6.5.87` (`6587000`) | AdMob Banner + Interstitial, Play Games Leaderboards/Achievements + Drive scope, Google Analytics v4 |
| **Social Sharing** | Facebook Android SDK 4.x (+ Bolts, Gson) | `com.facebook.*`, `ShareDialog` link post for `+1000` gold reward |
| **Localization** | English (default) & Russian (`RU`) | `res/values/strings.xml`, `res/values-ru/strings.xml`, `*_en`/`*_ru` atlas sprites |

---

## 2. High-Level Architecture

```
MainActivity (AndroidApplication + RelativeLayout)
  ├── LibGDX GLSurfaceView -> AmazingGearGame (Game + ContactListener proxy)
  │     ├── BaseScreen (Stage 64.28h virtual units + 0.27s curtain transition)
  │     │     ├── MenuScreen (+ BonusScreen overlay, GLSL invertColor shader toggle)
  │     │     ├── GameScreen extends BaseGameScreen (Box2D World, PauseScreen, Tutorial)
  │     │     ├── ScoresScreen extends BaseMoneyScreen (Game Over & Best Score modes)
  │     │     └── ShopScreen extends BaseShopScreen (3 Tabs: Gears, Backs, Specials + DialogScreen)
  │     └── Shared Utilities: Assets, Values, Sounds, Preference, ShopItem, ScreenshotFactory
  ├── DataBaseHelper (greenDAO SQLite: GEAR, BACK, GEAR_SETTINGS)
  ├── SkuManager + CheckoutApplication (Google Play Billing)
  ├── AdView (SMART_BANNER bottom overlay) & InterstitialAd
  ├── GoogleApiClient (Games + Drive APIs, release builds only)
  └── FacebookSdk (ShareDialog) & GoogleAnalytics Tracker (tracker.xml)
```

---

## 3. Specification Deliverables Index

| Deliverable | Document | Covers |
| --- | --- | --- |
| **1. Screen & Navigation Inventory** | [01-screens-and-navigation.md](file:///C:/Users/HP/Desktop/AG/analysis/01-screens-and-navigation.md) | Android components, `GameState` screens, modal overlays, transition mechanics, Back button routing, responsive viewport math |
| **2. UI Component Inventory** | [02-ui-components.md](file:///C:/Users/HP/Desktop/AG/analysis/02-ui-components.md) | Scene2D `Sprite`/`BodySprite`/`TextNumber`/`ItemGroup`/`ScrollGroup`/`ScrollTab3`/`ButtonListener`, Z-order hierarchies |
| **3. Design System Specification** | [03-design-system.md](file:///C:/Users/HP/Desktop/AG/analysis/03-design-system.md) | Exact RGBA palettes, GLSL color-invert dark mode shader, typography & digit rules, normalized `Values` spacing, elevation & micro-animations |
| **4. Interactions, Physics & State** | [04-interactions-physics-and-state.md](file:///C:/Users/HP/Desktop/AG/analysis/04-interactions-physics-and-state.md) | Box2D gravity/impulses/bitmasks, wall-slide, scrolling & recycling, difficulty curve, 11-step tutorial, shop/bonus/pause states, observed quirks |
| **5. Data Models, Storage & APIs** | [05-data-models-storage-and-apis.md](file:///C:/Users/HP/Desktop/AG/analysis/05-data-models-storage-and-apis.md) | SQLite DDL (`GEAR`, `BACK`, `GEAR_SETTINGS`), `SharedPreferences` keys, Shop pricing table, Play Billing / Games / AdMob / Analytics / FB interfaces |
| **6. Bundled Asset Inventory** | [06-bundled-assets.md](file:///C:/Users/HP/Desktop/AG/analysis/06-bundled-assets.md) | APK footprint, 32-bit native libs, `1080p`/`720p`/`480p` atlases (135 regions each), OGG Vorbis audio specs, fonts, Android `res/`, unused assets |
| **7. Unknowns & Limitations** | [07-unknowns-and-limitations.md](file:///C:/Users/HP/Desktop/AG/analysis/07-unknowns-and-limitations.md) | Host emulator/ADB absence, live billing/Play Games gaps, intentional secret redactions, dead/unwired code paths, modern SDK/64-bit caveats |
| **8. Implementation Plan** | [08-implementation-plan.md](file:///C:/Users/HP/Desktop/AG/analysis/08-implementation-plan.md) | Prioritized Phase 0–5 clean-room rebuild roadmap & QA checklist |
