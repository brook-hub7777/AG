import React from "react";
import { AtlasSprite, AtlasTextNumber } from "../components/StagePrimitives";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";

interface BonusScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  invert: boolean;
  russian: boolean;
  bonusAmount: number;
  onClaim: (amount: number) => void;
}

/**
 * Exact 1:1 port of `com.venvear.amazinggear.screen.BonusScreen`:
 * Shows translucent dimmer (`black_back @ 0.15`), card (`buy_back`),
 * localized "DAILY BONUS" header, centered gold coin payout (`bonuscount * 25`),
 * and green `GET` button (`btn_get_*`).
 */
export const BonusScreen: React.FC<BonusScreenProps> = ({
  atlas,
  values,
  invert,
  russian,
  bonusAmount,
  onClaim,
}) => {
  const loc = russian ? "ru" : "en";
  const tableX = (values.width - values.dialogBuyTable.width) / 2.0;
  const tableY = (FIXED_HEIGHT - values.dialogBuyTable.height) / 2.0;

  const btnX = (values.width - values.bonusBtn.width) / 2.0;
  const btnY = tableY + 0.9;

  // Center gold coin value (`BonusScreen.java` lines 12-22, default TextNumber betweens=1.1)
  const textWidth = values.textMoneyInBonus.width * 1.1;
  let moneyX = values.width / 2.0 - textWidth / 2.0;
  if (bonusAmount > 9) moneyX -= textWidth / 2.0;
  if (bonusAmount > 99) moneyX -= textWidth / 2.0;
  if (bonusAmount > 999) moneyX -= textWidth / 2.0;
  if (bonusAmount > 9999) moneyX -= textWidth / 2.0;
  if (bonusAmount > 99999) moneyX -= textWidth / 2.0;
  if (bonusAmount > 999999) moneyX -= textWidth / 2.0;
  const moneyY = (FIXED_HEIGHT - values.textMoneyInBonus.height) / 2.0 - 1.0;

  // Vertically center "DAILY BONUS" text between `moneyY + height` and `tableY + height`
  const titleX = (values.width - values.bonusText.width) / 2.0;
  const titleY =
    moneyY +
    values.textMoneyInBonus.height +
    (tableY +
      values.dialogBuyTable.height -
      moneyY -
      values.textMoneyInBonus.height -
      values.bonusText.height) /
      2.0;

  return (
    <div
      className="absolute inset-0 z-20"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="fixed inset-0"
        style={{ backgroundColor: invert ? "#fff" : "#000", opacity: 0.15 }}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="buy_back"
        x={tableX}
        y={tableY}
        width={values.dialogBuyTable.width}
        height={values.dialogBuyTable.height}
        invert={invert}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`text_daily_bonus_${loc}`}
        x={titleX}
        y={titleY}
        width={values.bonusText.width}
        height={values.bonusText.height}
        invert={invert}
      />

      <AtlasTextNumber
        atlas={atlas}
        values={values}
        prefix="b"
        count={6}
        value={bonusAmount}
        x={moneyX}
        y={moneyY}
        digitW={values.textMoneyInBonus.width}
        digitH={values.textMoneyInBonus.height}
        invert={invert}
        betweens={1.1}
        showNulls={false}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`btn_get_${loc}`}
        x={btnX}
        y={btnY}
        width={values.bonusBtn.width}
        height={values.bonusBtn.height}
        invert={invert}
        isButton
        onClick={() => onClaim(bonusAmount)}
        title="Claim Daily Bonus"
      />
    </div>
  );
};
