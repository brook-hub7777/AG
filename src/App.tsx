import { UI_COLORS, themeColor } from "./core/designTokens";
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Sounds } from "./core/sounds";
import {
  type MedalTier,
  type StoreSnapshot,
  initStore,
  resetAllStorage,
  savePrefs,
  saveSettings,
} from "./core/storage";
import { ALPHA_TIME, computeViewportValues, menuHeight } from "./core/values";
import { GameScreen } from "./screens/GameScreen";
import { MenuScreen } from "./screens/MenuScreen";
import { ScoresScreen } from "./screens/ScoresScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { type SlicedTextureAtlas, loadOriginalAtlas } from "./utils/atlasLoader";

type ScreenRoute = "MENU" | "GAME" | "OVER" | "SHOP";

const COUNT_MILESTONES = [1, 50, 100, 250, 500, 1000, 1500, 2000] as const;

export const App: React.FC = () => {
  const [store, setStore] = useState<StoreSnapshot>(() => initStore());
  const [atlas, setAtlas] = useState<SlicedTextureAtlas | null>(null);
  const [atlasError, setAtlasError] = useState<string | null>(null);

  const [screen, setScreen] = useState<ScreenRoute>("MENU");
  const [scoresModeArg, setScoresModeArg] = useState<number>(-1);
  const [runNonce, setRunNonce] = useState(0);
  const [russian, setRussian] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const [stagePixels, setStagePixels] = useState(() => ({
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: window.devicePixelRatio || 1,
  }));
  const { width, height, dpr } = stagePixels;
  const playing = screen === "GAME";
  const layoutHeight = playing ? height : menuHeight(width, height);
  const values = useMemo(
    () => computeViewportValues(width, layoutHeight, russian),
    [width, layoutHeight, russian]
  );

  useLayoutEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--stage-background", themeColor(UI_COLORS.primaryCanvas, store.prefs.invertColor));
    return () => { root.style.removeProperty("--stage-background"); };
  }, [store.prefs.invertColor]);

  // Shared BaseScreen 0.27s curtain transition state (`alpha 0..1`)
  const [curtainAlpha, setCurtainAlpha] = useState(1.0);
  const transitionRafRef = useRef<number>(0);
  const transitionLockRef = useRef(false);

  // Toast message (simulating MainActivity.showToast)
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const toastTimerRef = useRef<number>(0);

  // Collapsible Sandbox / Inspector Drawer (outside stage chrome)
  const [devOpen, setDevOpen] = useState(false);
  const [gameTelemetry, setGameTelemetry] = useState({
    score: 0,
    stepHelp: -1,
    renderHz: 60,
    percent: 60,
    paused: false,
  });

  const handleUpdateStore = useCallback(
    (updater: (prev: StoreSnapshot) => StoreSnapshot) => {
      setStore((prev) => updater(prev));
    },
    []
  );

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }, []);

  // Use the same bundled interface on web and native.
  useEffect(() => {
    let alive = true;
    loadOriginalAtlas()
      .then((loaded) => {
        if (!alive) return;
        setAtlas(loaded);
      })
      .catch((err) => {
        if (!alive) return;
        setAtlasError(err instanceof Error ? err.message : String(err));
      });
    void Sounds.preloadAll();
    return () => {
      alive = false;
    };
  }, []);

  // Sync mute preference with SoundEngine
  useEffect(() => {
    Sounds.setMuted(store.prefs.muteSounds);
  }, [store.prefs.muteSounds]);

  // Measure once for both world coordinates and the canvas backing store.
  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) {
        setStagePixels({ width, height, dpr: window.devicePixelRatio || 1 });
      }
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);

    // A monitor change can alter DPR without resizing the CSS box.
    let resolution: MediaQueryList;
    const watchResolution = () => {
      measure();
      resolution = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
      resolution.addEventListener("change", watchResolution, { once: true });
    };
    watchResolution();
    return () => {
      observer.disconnect();
      resolution.removeEventListener("change", watchResolution);
    };
  }, []);

  const animateCurtain = useCallback(
    (from: number, to: number, durationSec: number, onDone?: () => void) => {
      cancelAnimationFrame(transitionRafRef.current);
      const start = performance.now();
      const durationMs = Math.max(1, durationSec * 1000);
      setCurtainAlpha(from);

      const tick = (now: number) => {
        const elapsed = now - start;
        const p = Math.min(1, elapsed / durationMs);
        setCurtainAlpha(from + (to - from) * p);
        if (p < 1) {
          transitionRafRef.current = requestAnimationFrame(tick);
        } else {
          onDone?.();
        }
      };

      transitionRafRef.current = requestAnimationFrame(tick);
    },
    []
  );

  // Initial MenuScreen.show() fade-in when atlas finishes loading
  useEffect(() => {
    if (!atlas) return;
    transitionLockRef.current = true;
    animateCurtain(1.0, 0.0, ALPHA_TIME, () => {
      transitionLockRef.current = false;
    });
  }, [atlas, animateCurtain]);

  const navigateWithFade = useCallback(
    (target: ScreenRoute, scoreArg = -1) => {
      if (transitionLockRef.current) return;
      transitionLockRef.current = true;

      animateCurtain(0.0, 1.0, ALPHA_TIME, () => {
        if (target === "OVER") {
          setScoresModeArg(scoreArg);
        }
        if (target === "GAME") {
          setRunNonce((n) => n + 1);
          setScreen("GAME");
          // GameScreen manages its own initial fade-in (1.0 -> 0.0) on canvas
          setCurtainAlpha(0.0);
          transitionLockRef.current = false;
          return;
        }
        setScreen(target);
        animateCurtain(1.0, 0.0, ALPHA_TIME, () => {
          transitionLockRef.current = false;
        });
      });
    },
    [animateCurtain]
  );

  const handleTutorialComplete = useCallback(() => {
    setStore((prev) => {
      const nextPrefs = { ...prev.prefs, firstlaunch: false };
      savePrefs(nextPrefs);
      return { ...prev, prefs: nextPrefs };
    });
  }, []);

  const handleGameOver = useCallback(
    (finalScore: number) => {
      // Match ScoresScreen.score(score): award medals, increment games, submit score, credit +score coins
      setStore((prev) => {
        const nextBest = Math.max(prev.prefs.bestScore, finalScore);
        const nextCount = prev.prefs.countPlayGame + 1;

        const nextMedals = { ...prev.prefs.unlockedMedals };
        let awardedTier: MedalTier | null = null;
        if (finalScore >= 30) awardedTier = "GOLD";
        else if (finalScore >= 20) awardedTier = "SILVER";
        else if (finalScore >= 10) awardedTier = "BRONZE";
        if (awardedTier) nextMedals[awardedTier] = true;

        const nextMilestones = { ...prev.prefs.unlockedCountGames };
        for (const m of COUNT_MILESTONES) {
          if (nextCount >= m) nextMilestones[m] = true;
        }

        const nextSubmitted = { ...prev.prefs.submittedScores };
        if (finalScore > 0) nextSubmitted[finalScore] = true;

        const nextPrefs = {
          ...prev.prefs,
          bestScore: nextBest,
          countPlayGame: nextCount,
          unlockedMedals: nextMedals,
          unlockedCountGames: nextMilestones,
          submittedScores: nextSubmitted,
        };
        const nextSettings =
          finalScore > 0
            ? { ...prev.settings, bitcoin: prev.settings.bitcoin + finalScore }
            : prev.settings;

        savePrefs(nextPrefs);
        if (finalScore > 0) saveSettings(nextSettings);
        return { ...prev, prefs: nextPrefs, settings: nextSettings };
      });

      // GameSimulation already completed 0 -> 1 fadeOutGameOver curtain; fade 1 -> 0 into ScoresScreen
      setScoresModeArg(finalScore);
      setScreen("OVER");
      transitionLockRef.current = true;
      animateCurtain(1.0, 0.0, ALPHA_TIME, () => {
        transitionLockRef.current = false;
      });
    },
    [animateCurtain]
  );

  const handleExitGameToMenu = useCallback(() => {
    navigateWithFade("MENU");
  }, [navigateWithFade]);

  return (
    <main className="relative h-dvh w-screen overflow-hidden">
      <div ref={stageRef} className={playing ? "absolute inset-0" : "menu-safe-area"}>
        <div className="relative w-full" style={{ height: playing ? "100%" : layoutHeight }}>
          {atlasError && (
            <div className="flex h-full w-full flex-col items-center justify-center bg-neutral-900 p-6 text-center text-sm text-red-400">
              <p className="font-bold">Unable to load graphics</p>
              <p className="mt-2 font-mono text-xs text-neutral-300">{atlasError}</p>
            </div>
          )}

          {!atlas && !atlasError && (
            <div className="flex h-full w-full items-center justify-center text-xs tracking-widest text-neutral-400 uppercase">
              Loading...
            </div>
          )}

          {atlas && screen === "MENU" && (
            <MenuScreen
              atlas={atlas}
              values={values}
              store={store}
              russian={russian}
              onUpdateStore={handleUpdateStore}
              onNavigate={(target, arg) => navigateWithFade(target, arg)}
              onRate={() => showToast("Google Play link: com.birukyirsaw.amazinggear")}
            />
          )}

          {atlas && screen === "GAME" && (
            <GameScreen
              atlas={atlas}
              values={values}
              store={store}
              runNonce={runNonce}
              canvasWidth={Math.max(1, Math.round(width * dpr))}
              canvasHeight={Math.max(1, Math.round(height * dpr))}
              onTutorialComplete={handleTutorialComplete}
              onGameOver={handleGameOver}
              onExitToMenu={handleExitGameToMenu}
              onTelemetry={import.meta.env.PROD ? undefined : setGameTelemetry}
            />
          )}

          {atlas && screen === "OVER" && (
            <ScoresScreen
              atlas={atlas}
              values={values}
              store={store}
              russian={russian}
              modeScore={scoresModeArg}
              stageHeightPx={layoutHeight}
              onNavigate={(target) => navigateWithFade(target)}
              onLeaderboard={() =>
                showToast(`Best Score: ${store.prefs.bestScore} · Games: ${store.prefs.countPlayGame}`)
              }
              onShare={(scoreVal) =>
                showToast(`Ready to share score ${scoreVal}!`)
              }
            />
          )}

          {atlas && screen === "SHOP" && (
            <ShopScreen
              atlas={atlas}
              values={values}
              store={store}
              russian={russian}
              stageHeightPx={layoutHeight}
              onUpdateStore={handleUpdateStore}
              onNavigate={(target) => navigateWithFade(target)}
              onToast={showToast}
            />
          )}
        </div>

        {/* Toast Overlay */}
        {toastMsg && (
          <div className="pointer-events-none absolute inset-x-4 bottom-4 z-40 flex justify-center">
            <div className="rounded-full bg-neutral-900/90 px-4 py-1.5 text-center text-xs font-medium text-white shadow-lg ring-1 ring-white/20 backdrop-blur-sm">
              {toastMsg}
            </div>
          </div>
        )}

        {/* Shared BaseScreen 0.27s Fade Curtain Overlay (`#000000` in both themes) */}
        {curtainAlpha > 0.001 && (
          <div
            style={{
              backgroundColor: `rgba(0, 0, 0, ${Math.min(1, Math.max(0, curtainAlpha))})`,
            }}
            className="pointer-events-auto fixed inset-0 z-50"
          />
        )}
      </div>

      {!import.meta.env.PROD && (<>
      <button
        type="button"
        onClick={() => setDevOpen((o) => !o)}
        className="fixed right-3 bottom-3 z-50 rounded-full bg-neutral-900/90 px-3 py-1.5 text-[11px] font-semibold text-neutral-300 shadow-lg ring-1 ring-white/15 backdrop-blur hover:bg-neutral-800 hover:text-white"
      >
        {devOpen ? "Close QA" : "QA Tools"}
      </button>

      {devOpen && (
        <aside className="fixed right-3 bottom-12 z-50 w-[300px] space-y-2.5 rounded-2xl border border-white/15 bg-neutral-900/95 p-3.5 text-xs text-neutral-200 shadow-2xl backdrop-blur">
          <div className="flex items-center justify-between border-b border-white/10 pb-2">
            <span className="font-bold text-white">Amazing Gear · QA Inspector</span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
              {atlas ? `${atlas.listRegionNames().length} regions` : "..."}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] text-neutral-300">
            <div>Screen: {screen}</div>
            <div>Width: {values.width.toFixed(2)}</div>
            <div>Gold: {store.settings.bitcoin}</div>
            <div>Diamonds: {store.settings.diamond}</div>
            <div>Best: {store.prefs.bestScore}</div>
            <div>Games: {store.prefs.countPlayGame}</div>
            {screen === "GAME" && (
              <>
                <div>Score: {gameTelemetry.score}</div>
                <div>Hz: {gameTelemetry.renderHz}</div>
              </>
            )}
          </div>

          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setRussian((r) => !r)}
              className="rounded-lg bg-neutral-800 px-2.5 py-1.5 font-medium hover:bg-neutral-700"
            >
              Locale: {russian ? "RU" : "EN"}
            </button>
            <button
              type="button"
              onClick={() => {
                setStore((prev) => {
                  const next = { ...prev.prefs, firstlaunch: true };
                  savePrefs(next);
                  return { ...prev, prefs: next };
                });
                navigateWithFade("GAME");
              }}
              className="rounded-lg bg-indigo-600 px-2.5 py-1.5 font-medium text-white hover:bg-indigo-500"
            >
              Replay Tutorial
            </button>
            <button
              type="button"
              onClick={() => {
                setStore((prev) => {
                  const next = {
                    ...prev.settings,
                    bitcoin: prev.settings.bitcoin + 10000,
                    diamond: prev.settings.diamond + 10,
                  };
                  saveSettings(next);
                  return { ...prev, settings: next };
                });
              }}
              className="rounded-lg bg-amber-600 px-2.5 py-1.5 font-medium text-white hover:bg-amber-500"
            >
              +10k Gold / +10 💎
            </button>
            <button
              type="button"
              onClick={() => {
                setStore((prev) => {
                  const next = {
                    ...prev.settings,
                    bonus: true,
                    bonuscount: prev.settings.bonuscount + 1,
                  };
                  saveSettings(next);
                  return { ...prev, settings: next };
                });
                if (screen !== "MENU") navigateWithFade("MENU");
              }}
              className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-medium text-white hover:bg-emerald-500"
            >
              Trigger Daily Bonus
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setStore(resetAllStorage());
              setScoresModeArg(-1);
              navigateWithFade("MENU");
            }}
            className="w-full rounded-lg bg-rose-900/70 px-2.5 py-1.5 font-medium text-rose-100 hover:bg-rose-800"
          >
            Reset All Saved Data
          </button>
        </aside>
      )}
      </>)}
    </main>
  );
};

export default App;
