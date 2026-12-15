import React, { useEffect, useState } from "react";
import {
  AtlasSprite,
  AtlasTextNumber,
  type CurrencyPopupEvent,
  FloatingCurrencyDelta,
} from "../components/StagePrimitives";
import type { StoreSnapshot } from "../core/storage";
import type { ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";

interface ScoresScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  store: StoreSnapshot;
  russian: boolean;
  /** `>= 0` shows Game Over summary; `< 0` shows View Best mode from Menu */
  modeScore: number;
  stageHeightPx: number;
  onNavigate: (target: "GAME" | "MENU") => void;
  onLeaderboard: () => void;
  onShare: (score: number) => void;
}

const MEDAL_REGIONS = ["medal_none", "medal_bronze", "medal_silver", "medal_gold"] as const;

/**
 * Exact 1:1 port of `com.venvear.amazinggear.screen.ScoresScreen` (dual Game Over / View Best modes)
 * + `BaseMoneyScreen` floating `+score` gold coin reward.
 */
export const ScoresScreen: React.FC<ScoresScreenProps> = ({
  atlas,
  values,
  store,
  russian,
  modeScore,
  stageHeightPx,
  onNavigate,
  onLeaderboard,
  onShare,
}) => {
  const inv = store.prefs.invertColor;
  const loc = russian ? "ru" : "en";
  const isGameOver = modeScore >= 0;

  const [popups, setPopups] = useState<CurrencyPopupEvent[]>([]);

  // Spawn BaseMoneyScreen `+score` popup once on entering Game Over with score > 0
  useEffect(() => {
    if (modeScore <= 0) return;
    const id = Date.now() + Math.random();
    setPopups([{ id, kind: "bitcoin", delta: modeScore }]);
    const timer = window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 2200);
    return () => window.clearTimeout(timer);
  }, [modeScore]);

  const btnLeaderboardX = (values.width - values.btnLeaderboard.width) / 2.0;
  const btnLeaderboardY = 32.14 - values.btnBelowTable.height - 4.0;

  const btnHomeX = btnLeaderboardX - values.btnBelowTable2.width - 1.5;
  const btnShareX = btnLeaderboardX + values.btnLeaderboard.width + 1.5;

  const btnPlayX = (values.width - values.btnBigPlay.width) / 2.0;
  const btnPlayY = btnLeaderboardY - values.btnBigPlay.height - 5.0;

  const tableX = (values.width - values.scoresTable.width) / 2.0;
  const tableY = 32.14;

  const titleSize = isGameOver ? values.gameOver : values.scores;
  const titleX = (values.width - titleSize.width) / 2.0;
  const titleY = 48.21 + values.scoresTable.height / 2.0 - values.gameOver.height / 2.0;

  const medalX = values.width / 2.0 + 4.0;
  const medalY = (values.scoresTable.height - values.medal.height) / 2.0 + 32.14;

  const displayScore = isGameOver ? modeScore : store.prefs.bestScore;
  let medalIndex = 0;
  if (displayScore >= 10) medalIndex = 1;
  if (displayScore >= 20) medalIndex = 2;
  if (displayScore >= 30) medalIndex = 3;

  const bitcoinX = tableX + 4.6;
  const bitcoinY = tableY + 0.81;
  const diamondX = tableX + 20.0;
  const diamondY = tableY + 0.81;

  // ScoresScreen.fixPosition(bestScore)
  const bestVal = store.prefs.bestScore;
  let bestScoreX = values.width / 2.0 - 9.6;
  if (bestVal > 9) bestScoreX -= values.textBest.width / 2.0;
  if (bestVal > 99) bestScoreX -= values.textBest.width / 2.0;
  if (bestVal > 999) bestScoreX -= values.textBest.width / 2.0;
  const bestScoreY = medalY + 0.285;

  // ScoresScreen `best` label with RU offset override
  let bestLabelX = values.width / 2.0 - 7.3215 - values.best.width / 2.0;
  let bestLabelY = values.scoresTable.height + 32.14 - values.best.height / 2.0 - 2.85;
  if (russian) {
    bestLabelX += 1.9;
    bestLabelY -= 0.1;
  }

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
        region="play_big"
        x={btnPlayX}
        y={btnPlayY}
        width={values.btnBigPlay.width}
        height={values.btnBigPlay.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("GAME")}
        title="Play"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="home_short"
        x={btnHomeX}
        y={btnLeaderboardY}
        width={values.btnBelowTable2.width}
        height={values.btnBelowTable2.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("MENU")}
        title="Home"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="leaderboard"
        x={btnLeaderboardX}
        y={btnLeaderboardY}
        width={values.btnLeaderboard.width}
        height={values.btnLeaderboard.height}
        invert={inv}
        isButton
        onClick={onLeaderboard}
        title="Leaderboard"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="share"
        x={btnShareX}
        y={btnLeaderboardY}
        width={values.btnBelowTable2.width}
        height={values.btnBelowTable2.height}
        invert={inv}
        isButton
        onClick={() => onShare(displayScore)}
        title="Share"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`scores_table_${loc}`}
        x={tableX}
        y={tableY}
        width={values.scoresTable.width}
        height={values.scoresTable.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={isGameOver ? `game_over_${loc}` : `scores_text_${loc}`}
        x={titleX}
        y={titleY}
        width={titleSize.width}
        height={titleSize.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={MEDAL_REGIONS[medalIndex]}
        x={medalX}
        y={medalY}
        width={values.medal.width}
        height={values.medal.height}
        invert={inv}
      />

      {isGameOver ? (
        <>
          <AtlasTextNumber
            atlas={atlas}
            values={values}
            prefix="_"
            count={3}
            value={modeScore}
            x={values.width / 2.0 - 11.0}
            y={43.96}
            digitW={values.textScore.width}
            digitH={values.textScore.height}
            invert={inv}
          />
          <AtlasTextNumber
            atlas={atlas}
            values={values}
            prefix="_"
            count={3}
            value={store.prefs.bestScore}
            x={values.width / 2.0 - 11.0}
            y={37.61}
            digitW={values.textScore.width}
            digitH={values.textScore.height}
            invert={inv}
          />
        </>
      ) : (
        <>
          <AtlasSprite
            atlas={atlas}
            values={values}
            region="back_white"
            x={values.width / 2.0 - values.patch.width + 0.5}
            y={37.61}
            width={values.patch.width}
            height={values.patch.height}
            invert={inv}
          />
          <AtlasSprite
            atlas={atlas}
            values={values}
            region={`best_text_${loc}`}
            x={bestLabelX}
            y={bestLabelY}
            width={values.best.width}
            height={values.best.height}
            invert={inv}
          />
          <AtlasTextNumber
            atlas={atlas}
            values={values}
            prefix="_"
            count={3}
            value={bestVal}
            x={bestScoreX}
            y={bestScoreY}
            digitW={values.textBest.width}
            digitH={values.textBest.height}
            invert={inv}
          />
        </>
      )}

      {/* Currency counters */}
      <AtlasTextNumber
        atlas={atlas}
        values={values}
        prefix="b"
        count={6}
        value={store.settings.bitcoin}
        x={bitcoinX}
        y={bitcoinY}
        digitW={values.textMoneyInScores.width}
        digitH={values.textMoneyInScores.height}
        invert={inv}
        betweens={1.2}
        showNulls
      />

      <AtlasTextNumber
        atlas={atlas}
        values={values}
        prefix="d"
        count={4}
        value={store.settings.diamond}
        x={diamondX}
        y={diamondY}
        digitW={values.textMoneyInScores.width}
        digitH={values.textMoneyInScores.height}
        invert={inv}
        betweens={1.2}
        showNulls
      />

      {popups.map((p) => (
        <FloatingCurrencyDelta
          key={p.id}
          atlas={atlas}
          values={values}
          invert={inv}
          anchorX={p.kind === "bitcoin" ? bitcoinX : diamondX}
          anchorY={p.kind === "bitcoin" ? bitcoinY : diamondY}
          kind={p.kind}
          delta={p.delta}
          stageHeightPx={stageHeightPx}
        />
      ))}
    </div>
  );
};
