import React from "react";
import { AtlasSprite } from "../components/StagePrimitives";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";

interface DialogScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  invert: boolean;
  russian: boolean;
  onYes: () => void;
  onNo: () => void;
}

/**
 * Exact 1:1 port of `com.venvear.amazinggear.screen.shop.DialogScreen`:
 * Displays `black_back` at 25% alpha, `buy_back` dialog card,
 * `text_buy_*` ("Do you want to buy it?"), and `btn_yes_*` / `btn_no_*`.
 */
export const DialogScreen: React.FC<DialogScreenProps> = ({
  atlas,
  values,
  invert,
  russian,
  onYes,
  onNo,
}) => {
  const loc = russian ? "ru" : "en";
  const tableX = (values.width - values.dialogBuyTable.width) / 2.0;
  const tableY = (FIXED_HEIGHT - values.dialogBuyTable.height) / 2.0;

  const textX = (values.width - values.dialogBuyText.width) / 2.0;
  const textY = 30.74;

  const yesX = tableX + 1.0;
  const btnY = tableY + 1.0;
  const noX = tableX + values.dialogBuyTable.width - values.dialogBuyBtn.width - 1.0;

  return (
    <div
      className="absolute inset-0 z-30"
      onPointerDown={(e) => e.stopPropagation()}
    >
      <div
        className="fixed inset-0"
        style={{ backgroundColor: invert ? "#fff" : "#000", opacity: 0.25 }}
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
        region={`text_buy_${loc}`}
        x={textX}
        y={textY}
        width={values.dialogBuyText.width}
        height={values.dialogBuyText.height}
        invert={invert}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`btn_yes_${loc}`}
        x={yesX}
        y={btnY}
        width={values.dialogBuyBtn.width}
        height={values.dialogBuyBtn.height}
        invert={invert}
        isButton
        onClick={onYes}
        title="Yes"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`btn_no_${loc}`}
        x={noX}
        y={btnY}
        width={values.dialogBuyBtn.width}
        height={values.dialogBuyBtn.height}
        invert={invert}
        isButton
        onClick={onNo}
        title="No"
      />
    </div>
  );
};
