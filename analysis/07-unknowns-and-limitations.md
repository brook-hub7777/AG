# Unknowns, Gaps & Limitations (`com.venvear.amazinggear` v2.0.0)

This section documents all areas where behavior could not be dynamically verified or where constraints/missing runtime infrastructure leave bounded gaps for an independent rebuild.

---

## 1. Runtime & Device Verification Limitations

1. **No live Android emulator or ADB runtime capture:**
   * Host inspection (`inspect_adb_client` and local SDK/emulator directory scans across `Program Files`, `Program Files (x86)`, `AppData\Local`, `Microvirt`, `Bluestacks`, and `.android`) confirmed **no `adb` executable and no installed Android emulator / AVD** exist on this machine.
   * Consequently, live phone vs. tablet UI screenshots, touch latency feel, AdMob banner visual overlap against bottom Menu/Scores buttons on short viewports (`e.g., 16:9` vs `3:4`), actual frame-rate variance in `world.step(Gdx.graphics.getDeltaTime(), ...)`, and runtime `ShaderProgram` driver compatibility could **not** be dynamically observed.
   * *Mitigation:* Every layout coordinate, sprite size, Box2D body/sensor parameter, color hex, shader line, and state transition was directly verified from decoded static Java bytecode and extracted PNG/atlas/OGG assets.

2. **Play Store live billing & Play Games server responses unavailable:**
   * Live Play Store localized IAP currency/price formatting (`Sku.price`, `Sku.title`, `Sku.description`) for `gold1`, `gold2`, and `gold5` could not be queried from Google Play servers. Exact USD pricing (`$0.99`, `$1.99`, `$4.99`) is observed directly inside the bundled English artwork (`itemshop3_en`–`itemshop5_en`), while actual Play Console billing catalog prices are runtime server data.
   * Actual unlock titles, descriptions, icons, and XP rewards for `leaderboard_scores` and the `14` `achievement_*` IDs live on Google Play Games Console servers (the APK contains only opaque resource IDs).

3. **Facebook SDK & AdMob server behavior:**
   * Note that modern Facebook SDK (`ShareDialog` link `setContentTitle` deprecation / `postId` visibility restrictions without `publish_actions` / user login permissions) and retired legacy AdMob/Google Analytics v4 (`UA-` Universal Analytics sunset / Play Services `6587000` deprecation) could not be tested live against remote endpoints.

---

## 2. Intentional Redactions (Security & Constraint Compliance)

Per task constraints, the following sensitive or proprietary artifacts present in the APK were **excluded or redacted** and must be freshly provisioned for any independent rebuild:

* **Google Play Billing RSA Public Key & Obfuscation Helpers:** `CheckoutApplication`'s `x()`, `fromX()`, `toX()`, `<clinit>()`, and `<init>()` key-assembly logic (`CheckoutApplication$1`). *(Note: `CheckoutApplication.getCheckout()` and `SkuManager` public purchase flow behavior were documented cleanly without exposing key material.)*
* **Ad Unit IDs & Tracking Keys:** Hardcoded AdMob Banner & Interstitial IDs inside `MainActivity.initAds()`, Google Analytics `ga_trackingId` in `res/xml/tracker.xml`, Play Games `app_id` / `leaderboard_scores` / `achievement_*` IDs in `strings.xml`, and `facebook_app_id`.
* **APK Signing Certificates (`META-INF/`):** Not extracted or exposed.
* **Proprietary SDK Internals:** `com.google.android.gms.*`, `com.facebook.*`, `org.solovyev.android.checkout.*`, `de.greenrobot.dao.*`, and `com.badlogic.gdx.*` internals were not redistributed beyond noting their public interfaces and versions.

---

## 3. Code-Level Ambiguities & Dead/Partially Wired Code Observed

1. **`CheckoutApplication$1` exact `PurchaseVerifier` customization:** While DEX string scan observed `"Default purchase verification procedure is used, please read https://github.com/serso/android-checkout#purchase-verification"`, `CheckoutApplication.<init>` / `$1` was intentionally skipped due to adjacent RSA key assembly (`x/fromX/toX`), so it is **unverified** whether the app delegates solely to Checkout's `DefaultPurchaseVerifier` or overrides `verify(...)`.
2. **Legacy / unused assets and code paths:**
   * **`musicOn` / `musicOff` & `Preference.muteMusic()`:** UI sprite loaded and `MenuScreen.music` field declared, yet never instantiated or added to stage, and no music audio file is bundled.
   * **`gear_grey`, `brick`, `brick_grey`, `Assets.help`, `Values.HELP`, `Values.BTN_BELOW_TABLE`:** Unused assets/constants carried over from earlier development (`v1.x` legacy artifacts).
   * **`ToastEnum.FIVE_DOLLARS`:** Enum member exists with no handler in `MainActivity.showToast`.
   * **Remote/dynamic ad config (`Preference.banner()`, `inters()`, `showInter()`):** Read methods exist (`GameScreen.gameover` uses `Preference.showInter()`, which defaults `0` so Game Over interstitials never trigger unless a missing writer enables it; `showInterstisial(false)` falls back to `Preference.inters()` only if `interstitialAd == null`), but **no writer calls** exist anywhere in the APK.
   * **Russian Play Games / Toast wording nuance:** Full text labels baked into `*_ru.png` textures (`itemshop0_ru`..`5_ru`, `rate_ru`, etc.) were cross-checked by pixel dimensions and manifest/`strings.xml` (`already_facebook`, `need_more_money`, `share_text`, `fb_text`), while pixel OCR/visual inspection of every `_ru` texture variant was not run individually (`_en` textures were inspected visually in full).

---

## 4. Technical Gaps for an Independent Clean-Room Rebuild

1. **Android 64-bit ABI & Target SDK Requirement:** Bundled APK targets `SDK 22` and only `32-bit` (`armeabi`, `armeabi-v7a`, `x86`) native libs; modern Play Store builds require **64-bit (`arm64-v8a`, `x86_64`)**, **`targetSdkVersion >= 34/35`**, **`FileProvider`** instead of `file:///` screenshot URIs (`WRITE_EXTERNAL_STORAGE` scoped storage changes in Android 10+), and **Edge-to-Edge / WindowInsets** handling instead of hardcoded fullscreen flags.
2. **Physics Determinism:** Original uses variable `Gdx.graphics.getDeltaTime()` in `world.step(...)`; rebuilding with a **fixed physics timestep** (e.g., `1/60s` accumulator) prevents jump height/gravity variance on 90Hz/120Hz displays!
