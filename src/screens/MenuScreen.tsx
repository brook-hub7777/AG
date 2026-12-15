import React from "react";
import { AtlasSprite } from "../components/StagePrimitives";
import { savePrefs, saveSettings, type StoreSnapshot } from "../core/storage";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";
import { BonusScreen } from "./BonusScreen";

interface MenuScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  store: StoreSnapshot;
  russian: boolean;
  onUpdateStore: (updater: (prev: StoreSnapshot) => StoreSnapshot) => void;
  onNavigate: (target: "GAME" | "OVER" | "SHOP", scoreArg?: number) => void;
  onRate: () => void;
}

/**
 * Exact 1:1 port of `com.venvear.amazinggear.screen.MenuScreen`
 * using sliced `1080p` atlas regions and exact `Values` world coordinates.
 */
export const MenuScreen: React.FC<MenuScreenProps> = ({
  atlas,
  values,
  store,
  russian,
  onUpdateStore,
  onNavigate,
  onRate,
}) => {
  const inv = store.prefs.invertColor;
  const loc = russian ? "ru" : "en";

  const btnRateX = (values.width - values.btnHome.width) / 2.0;
  const btnRateY = 33.64;

  const btnPlayX = values.width / 2.0 - values.btnHome.width - 1.5;
  const btnPlayY = 29.64 - values.btnHome.height;

  const btnScoresX = values.width / 2.0 + 1.5;
  const btnScoresY = btnPlayY;

  const btnShopX = btnRateX;
  const btnShopY = btnPlayY - 4.0 - values.btnHome.height;

  const logoX = (values.width - values.logo.width) / 2.0;
  const logoY = (FIXED_HEIGHT + btnRateY) / 2.0 + 3.0 - values.logo.height / 2.0;

  const soundX = values.width / 2.0 - values.settings.width * 2.0 - 3.0;
  const soundY = (btnShopY - values.settings.height) / 2.0;
  const invertX = soundX + values.settings.width + 2.0;
  const scoreX = invertX + values.settings.width + 2.0;
  const rotateX = scoreX + values.settings.width + 2.0;

  // MenuScreen.show() places `warning` at `(btnShop.x + 2.0, btnShop.y + BTN_HOME.height - 3.0)`
  const warningX = btnShopX + 2.0;
  const warningY = btnShopY + values.btnHome.height - 3.0;

  const bonusAmount = store.settings.bonuscount * 25;

  return (
    <div className="relative h-full w-full overflow-hidden">
      <AtlasSprite
        atlas={atlas}
        values={values}
        region="back_white"
        x={0}
        y={0}
        width={values.back.width}
        height={values.back.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`rate_${loc}`}
        x={btnRateX}
        y={btnRateY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={onRate}
        title="Rate"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="play"
        x={btnPlayX}
        y={btnPlayY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("GAME")}
        title="Play"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="scores"
        x={btnScoresX}
        y={btnScoresY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("OVER", -1)}
        title="Scores"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop"
        x={btnShopX}
        y={btnShopY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={() => {
          if (store.prefs.warningShop) {
            onUpdateStore((prev) => {
              const nextPrefs = { ...prev.prefs, warningShop: false };
              savePrefs(nextPrefs);
              return { ...prev, prefs: nextPrefs };
            });
          }
          onNavigate("SHOP");
        }}
        title="Shop"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="logo"
        x={logoX}
        y={logoY}
        width={values.logo.width}
        height={values.logo.height}
        invert={inv}
      />

      {/* Settings Row: Sound, Invert Colors, Score HUD, Gear Rotate */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={store.prefs.muteSounds ? "sound_off" : "sound_on"}
        x={soundX}
        y={soundY}
        width={values.settings.width}
        height={values.settings.height}
        invert={inv}
        isButton
        onClick={() => {
          onUpdateStore((prev) => {
            const nextPrefs = { ...prev.prefs, muteSounds: !prev.prefs.muteSounds };
            savePrefs(nextPrefs);
            return { ...prev, prefs: nextPrefs };
          });
        }}
        title={store.prefs.muteSounds ? "Sound Off" : "Sound On"}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="invert"
        x={invertX}
        y={soundY}
        width={values.settings.width}
        height={values.settings.height}
        invert={inv}
        isButton
        onClick={() => {
          onUpdateStore((prev) => {
            const nextPrefs = { ...prev.prefs, invertColor: !prev.prefs.invertColor };
            savePrefs(nextPrefs);
            return { ...prev, prefs: nextPrefs };
          });
        }}
        title="Invert Colors"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={store.prefs.scoreOn ? "score_on" : "score_off"}
        x={scoreX}
        y={soundY}
        width={values.settings.width}
        height={values.settings.height}
        invert={inv}
        isButton
        onClick={() => {
          onUpdateStore((prev) => {
            const nextPrefs = { ...prev.prefs, scoreOn: !prev.prefs.scoreOn };
            savePrefs(nextPrefs);
            return { ...prev, prefs: nextPrefs };
          });
        }}
        title={store.prefs.scoreOn ? "Score On" : "Score Off"}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={store.prefs.rotate ? "rotate_on" : "rotate_off"}
        x={rotateX}
        y={soundY}
        width={values.settings.width}
        height={values.settings.height}
        invert={inv}
        isButton
        onClick={() => {
          onUpdateStore((prev) => {
            const nextPrefs = { ...prev.prefs, rotate: !prev.prefs.rotate };
            savePrefs(nextPrefs);
            return { ...prev, prefs: nextPrefs };
          });
        }}
        title={store.prefs.rotate ? "Rotate On" : "Rotate Off"}
      />

      {store.prefs.warningShop && (
        <AtlasSprite
          atlas={atlas}
          values={values}
          region="warning"
          x={warningX}
          y={warningY}
          width={values.warning.width}
          height={values.warning.height}
          invert={inv}
          className="ag-warning-bounce"
        />
      )}

      {store.settings.bonus && (
        <BonusScreen
          atlas={atlas}
          values={values}
          invert={inv}
          russian={russian}
          bonusAmount={bonusAmount}
          onClaim={(amount) => {
            onUpdateStore((prev) => {
              const nextSettings = {
                ...prev.settings,
                bonus: false,
                last: Date.now(),
                bitcoin: prev.settings.bitcoin + amount,
              };
              saveSettings(nextSettings);
              return { ...prev, settings: nextSettings };
            });
          }}
        />
      )}
    </div>
  );
};
