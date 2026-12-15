import React, { useState } from "react";
import {
  AtlasSprite,
  AtlasTextNumber,
  type CurrencyPopupEvent,
  FloatingCurrencyDelta,
} from "../components/StagePrimitives";
import { BACK_SKINS, GEAR_SKINS } from "../core/designTokens";
import {
  saveBacks,
  saveGears,
  savePrefs,
  saveSettings,
  type StoreSnapshot,
} from "../core/storage";
import { FIXED_HEIGHT, type ViewportValues } from "../core/values";
import type { SlicedTextureAtlas } from "../utils/atlasLoader";
import { DialogScreen } from "./DialogScreen";

interface ShopScreenProps {
  atlas: SlicedTextureAtlas;
  values: ViewportValues;
  store: StoreSnapshot;
  russian: boolean;
  stageHeightPx: number;
  onUpdateStore: (updater: (prev: StoreSnapshot) => StoreSnapshot) => void;
  onNavigate: (target: "GAME" | "MENU") => void;
  onToast: (msg: string) => void;
}

type PendingPurchase =
  | { kind: "gear"; index: number; price: number; isDiamond: boolean }
  | { kind: "back"; index: number; price: number; isDiamond: boolean }
  | { kind: "iap"; tier: 3 | 4 | 5; label: string; gold: number; diamond: number };

/**
 * Exact 1:1 port of `BaseShopScreen` + `ShopScreen` + `ItemGroup` + `ScrollGroup` + `ScrollTab3`
 * using sliced `1080p` atlas regions and exact `Values` world coordinates.
 */
export const ShopScreen: React.FC<ShopScreenProps> = ({
  atlas,
  values,
  store,
  russian,
  stageHeightPx,
  onUpdateStore,
  onNavigate,
  onToast,
}) => {
  const inv = store.prefs.invertColor;
  const loc = russian ? "ru" : "en";

  const [activeTab, setActiveTab] = useState<1 | 2 | 3>(1);
  const [scrollOffsetY, setScrollOffsetY] = useState(0);
  const [pendingDialog, setPendingDialog] = useState<PendingPurchase | null>(null);
  const [popups, setPopups] = useState<CurrencyPopupEvent[]>([]);

  const spawnDelta = (bitcoinDelta: number, diamondDelta: number) => {
    const newOnes: CurrencyPopupEvent[] = [];
    const base = Date.now() + Math.random();
    if (bitcoinDelta !== 0) {
      newOnes.push({ id: base, kind: "bitcoin", delta: bitcoinDelta });
    }
    if (diamondDelta !== 0) {
      newOnes.push({ id: base + 0.1, kind: "diamond", delta: diamondDelta });
    }
    if (newOnes.length === 0) return;
    setPopups((prev) => [...prev, ...newOnes]);
    window.setTimeout(() => {
      const ids = new Set(newOnes.map((p) => p.id));
      setPopups((prev) => prev.filter((p) => !ids.has(p.id)));
    }, 2200);
  };

  // Coordinates from BaseShopScreen.<init>
  const tableX = (values.width - values.shopTable.width) / 2.0;
  const tableY = (FIXED_HEIGHT - values.shopTable.height) / 2.0;

  const titleX = (values.width - values.shopText.width) / 2.0;
  const titleY =
    tableY +
    values.shopTable.height +
    (tableY - values.shopText.height) / 2.0;

  const topBarX = tableX;
  const topBarY = tableY + values.shopTable.height - values.shopTableTop.height;
  const wallBottomY = tableY + values.shopTableBottom.height;
  const rightWallX =
    (values.width + values.shopTableBottom.width) / 2.0 -
    values.shopTableWall.width;

  const bitcoinX = tableX + 5.2;
  const bitcoinY = tableY + 0.81;
  const diamondX = tableX + 23.0;
  const diamondY = tableY + 0.81;

  const tab1IconX =
    topBarX + values.shopTabWidth / 2.0 - values.shopTabGear.width / 2.0;
  const tab1IconY =
    topBarY + values.shopTableTop.height / 2.0 - values.shopTabGear.height / 2.0;

  const tab2IconX = (values.width - values.shopTabBrick.width) / 2.0;
  const tab2IconY =
    topBarY + values.shopTableTop.height / 2.0 - values.shopTabBrick.height / 2.0;

  const tab3IconX =
    topBarX + (values.shopTabWidth * 5.0) / 2.0 - values.shopTabShop.width / 2.0;
  const tab3IconY =
    topBarY +
    values.shopTableTop.height / 2.0 -
    values.shopTabShop.height / 2.0 +
    0.1;

  const selectorX = topBarX + (activeTab - 1) * values.shopTab.width;
  const selectorY = topBarY;

  const btnHomeX = values.width / 2.0 - values.btnHome.width - 1.5;
  const btnHomeY = (tableY - values.btnHome.height) / 2.0;
  const btnPlayX = values.width / 2.0 + 1.5;

  // Scroll arrows (`ScrollGroup.setSprites`: maxY > minY only when item count / 3 > 3, i.e., >= 12)
  const activeCount =
    activeTab === 1 ? store.gears.length : activeTab === 2 ? store.backs.length : 0;
  const maxScroll =
    activeCount / 3 > 3
      ? (Math.ceil(activeCount / 3) - 3) * values.shopItem.height -
        values.shopItemPositionYMax
      : 0;
  const showUpBtn = activeTab !== 3 && maxScroll > 0 && scrollOffsetY > 0.01;
  const showDownBtn =
    activeTab !== 3 && maxScroll > 0 && scrollOffsetY < maxScroll - 0.01;

  const btnUpX = (values.width - values.shopScrollButton.width) / 2.0;
  const btnUpY = topBarY - values.shopScrollButton.height - 0.75;
  const btnDownY = wallBottomY + 0.75;

  const canBuy = (isBitcoin: boolean, priceB: number, priceD: number) =>
    (store.settings.bitcoin >= priceB && isBitcoin) ||
    (store.settings.diamond >= priceD && !isBitcoin);

  const handleClickGear = (index: number) => {
    const rec = store.gears.find((g) => g.index === index);
    if (!rec) return;

    if (rec.exists) {
      onUpdateStore((prev) => {
        const nextSettings = { ...prev.settings, gear: index };
        saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      return;
    }

    const isBitcoin = !rec.diamond;
    const priceB = isBitcoin ? rec.price : 0;
    const priceD = !isBitcoin ? rec.price : 0;
    if (canBuy(isBitcoin, priceB, priceD)) {
      setPendingDialog({ kind: "gear", index, price: rec.price, isDiamond: rec.diamond });
    } else {
      onToast(isBitcoin ? "Need more gold!" : "Need more diamonds!");
    }
  };

  const handleClickBack = (index: number) => {
    const rec = store.backs.find((b) => b.index === index);
    if (!rec) return;

    if (rec.exists) {
      onUpdateStore((prev) => {
        const nextSettings = { ...prev.settings, brick: index };
        saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      return;
    }

    const isBitcoin = !rec.diamond;
    const priceB = isBitcoin ? rec.price : 0;
    const priceD = !isBitcoin ? rec.price : 0;
    if (canBuy(isBitcoin, priceB, priceD)) {
      setPendingDialog({ kind: "back", index, price: rec.price, isDiamond: rec.diamond });
    } else {
      onToast(isBitcoin ? "Need more gold!" : "Need more diamonds!");
    }
  };

  const handleClickTab3 = (index: number) => {
    switch (index) {
      case 0: {
        if (!store.prefs.alreadyPostFB) {
          onUpdateStore((prev) => {
            const nextSettings = {
              ...prev.settings,
              bitcoin: prev.settings.bitcoin + 1000,
            };
            const nextPrefs = { ...prev.prefs, alreadyPostFB: true };
            saveSettings(nextSettings);
            savePrefs(nextPrefs);
            return { ...prev, settings: nextSettings, prefs: nextPrefs };
          });
          spawnDelta(1000, 0);
          onToast("Shared! +1,000 Gold");
        } else {
          onToast("You have already received this bonus!");
        }
        break;
      }
      case 1: {
        if (canBuy(false, 0, 12)) {
          onUpdateStore((prev) => {
            const nextSettings = {
              ...prev.settings,
              bitcoin: prev.settings.bitcoin + 10000,
              diamond: prev.settings.diamond - 12,
            };
            saveSettings(nextSettings);
            return { ...prev, settings: nextSettings };
          });
          spawnDelta(10000, -12);
        } else {
          onToast("Need more diamonds!");
        }
        break;
      }
      case 2: {
        if (canBuy(true, 12000, 0)) {
          onUpdateStore((prev) => {
            const nextSettings = {
              ...prev.settings,
              bitcoin: prev.settings.bitcoin - 12000,
              diamond: prev.settings.diamond + 10,
            };
            saveSettings(nextSettings);
            return { ...prev, settings: nextSettings };
          });
          spawnDelta(-12000, 10);
        } else {
          onToast("Need more gold!");
        }
        break;
      }
      case 3:
        setPendingDialog({ kind: "iap", tier: 3, label: "$0.99", gold: 10000, diamond: 1 });
        break;
      case 4:
        setPendingDialog({ kind: "iap", tier: 4, label: "$1.99", gold: 20000, diamond: 5 });
        break;
      case 5:
        setPendingDialog({ kind: "iap", tier: 5, label: "$4.99", gold: 200000, diamond: 20 });
        break;
    }
  };

  const confirmPendingDialog = () => {
    const p = pendingDialog;
    setPendingDialog(null);
    if (!p) return;

    if (p.kind === "gear") {
      const priceB = p.isDiamond ? 0 : p.price;
      const priceD = p.isDiamond ? p.price : 0;
      onUpdateStore((prev) => {
        const nextGears = prev.gears.map((g) =>
          g.index === p.index ? { ...g, exists: true } : g
        );
        const nextSettings = {
          ...prev.settings,
          bitcoin: prev.settings.bitcoin - priceB,
          diamond: prev.settings.diamond - priceD,
          gear: p.index,
        };
        saveGears(nextGears);
        saveSettings(nextSettings);
        return { ...prev, gears: nextGears, settings: nextSettings };
      });
      spawnDelta(-priceB, -priceD);
    } else if (p.kind === "back") {
      const priceB = p.isDiamond ? 0 : p.price;
      const priceD = p.isDiamond ? p.price : 0;
      onUpdateStore((prev) => {
        const nextBacks = prev.backs.map((b) =>
          b.index === p.index ? { ...b, exists: true } : b
        );
        const nextSettings = {
          ...prev.settings,
          bitcoin: prev.settings.bitcoin - priceB,
          diamond: prev.settings.diamond - priceD,
          brick: p.index,
        };
        saveBacks(nextBacks);
        saveSettings(nextSettings);
        return { ...prev, backs: nextBacks, settings: nextSettings };
      });
      spawnDelta(-priceB, -priceD);
    } else if (p.kind === "iap") {
      onUpdateStore((prev) => {
        const nextSettings = {
          ...prev.settings,
          ads: false,
          bitcoin: prev.settings.bitcoin + p.gold,
          diamond: prev.settings.diamond + p.diamond,
        };
        saveSettings(nextSettings);
        return { ...prev, settings: nextSettings };
      });
      spawnDelta(p.gold, p.diamond);
      onToast(`Unlocked ${p.label} Pack (Ads Removed)`);
    }
  };

  const renderItemPriceX = (price: number): number => {
    const stepW = values.textMoneyInItem.width * 1.1; // ItemGroup default betweens=1.1
    let x = 2.6 + (3.0 * stepW) / 2.0;
    if (price > 9) x -= stepW / 2.0;
    if (price > 99) x -= stepW / 2.0;
    if (price > 999) x -= stepW / 2.0;
    if (price > 9999) x -= stepW / 2.0;
    if (price > 99999) x -= stepW / 2.0;
    if (price > 999999) x -= stepW / 2.0;
    return x;
  };

  const viewportItemsValues: ViewportValues = {
    ...values,
    width: values.shopItemsSize.width,
  };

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

      {/* Clipped inner item viewport (`SHOP_ITEMS_SIZE` at `(tableX, wallBottomY)`) */}
      <div
        style={{
          left: `${(tableX / values.width) * 100}%`,
          bottom: `${(wallBottomY / FIXED_HEIGHT) * 100}%`,
          width: `${(values.shopItemsSize.width / values.width) * 100}%`,
          height: `${(values.shopItemsSize.height / FIXED_HEIGHT) * 100}%`,
        }}
        className="absolute overflow-hidden"
      >
        {activeTab === 1 &&
          store.gears.map((g, i) => {
            const col = i % 3;
            const row = Math.floor(i / 3);
            const cellX = values.shopItemPositionX + col * values.shopItem.width;
            const cellY =
              values.shopItemPositionY - row * values.shopItem.height + scrollOffsetY;
            const previewOffset =
              (values.shopItem.width - values.shopItemGear.width) / 2.0;
            const selected = !g.exists ? false : store.settings.gear === g.index;
            const skin = GEAR_SKINS[g.index] ?? GEAR_SKINS[0];

            return (
              <AtlasSprite
                key={`gear-${g.index}`}
                atlas={atlas}
                values={viewportItemsValues}
                stageHeight={values.shopItemsSize.height}
                region="shop_item_back"
                  x={cellX}
                  y={cellY}
                  width={values.shopItem.width}
                  height={values.shopItem.height}
                  invert={inv}
                  isButton
                  pressScale={0.98}
                  playClickSound={false}
                  boundsCheckOnRelease={false}
                  onClick={() => handleClickGear(g.index)}
                  title={skin.name}
                >
                  <div
                    style={{
                      left: `${(previewOffset / values.shopItem.width) * 100}%`,
                      bottom: `${(previewOffset / values.shopItem.height) * 100}%`,
                      width: `${(values.shopItemGear.width / values.shopItem.width) * 100}%`,
                      height: `${(values.shopItemGear.height / values.shopItem.height) * 100}%`,
                    }}
                    className="pointer-events-none absolute"
                  >
                    <img
                      src={atlas.getDataUrl(skin.key, inv) ?? ""}
                      alt=""
                      draggable={false}
                      className="block h-full w-full object-fill"
                    />
                  </div>
                  {!g.exists && (
                    <>
                      <img
                        src={atlas.getDataUrl("shop_item_lock", inv) ?? ""}
                        alt=""
                        draggable={false}
                        className="pointer-events-none absolute inset-0 block h-full w-full object-fill"
                      />
                      <ItemPriceOverlay
                        atlas={atlas}
                        prefix={g.diamond ? "d" : "b"}
                        price={g.price}
                        posX={renderItemPriceX(g.price)}
                        posY={g.diamond ? 0.5 : 0.6}
                        itemSize={values.shopItem.width}
                        digitW={values.textMoneyInItem.width}
                        digitH={values.textMoneyInItem.height}
                        invert={inv}
                      />
                    </>
                  )}
                  {selected && (
                    <img
                      src={atlas.getDataUrl("shop_item_select", inv) ?? ""}
                      alt=""
                      draggable={false}
                      className="pointer-events-none absolute inset-0 block h-full w-full object-fill"
                    />
                  )}
                </AtlasSprite>
              );
            })}

          {activeTab === 2 &&
            store.backs.map((b, i) => {
              const col = i % 3;
              const row = Math.floor(i / 3);
              const cellX = values.shopItemPositionX + col * values.shopItem.width;
              const cellY =
                values.shopItemPositionY - row * values.shopItem.height + scrollOffsetY;
              const previewOffset =
                (values.shopItem.width - values.shopItemGear.width) / 2.0;
              const selected = !b.exists ? false : store.settings.brick === b.index;
              const skin = BACK_SKINS[b.index] ?? BACK_SKINS[0];

              return (
                <AtlasSprite
                  key={`back-${b.index}`}
                  atlas={atlas}
                  values={viewportItemsValues}
                  stageHeight={values.shopItemsSize.height}
                  region="shop_item_back"
                  x={cellX}
                  y={cellY}
                  width={values.shopItem.width}
                  height={values.shopItem.height}
                  invert={inv}
                  isButton
                  pressScale={0.98}
                  playClickSound={false}
                  boundsCheckOnRelease={false}
                  onClick={() => handleClickBack(b.index)}
                  title={skin.name}
                >
                  <div
                    style={{
                      left: `${(previewOffset / values.shopItem.width) * 100}%`,
                      bottom: `${(previewOffset / values.shopItem.height) * 100}%`,
                      width: `${(values.shopItemGear.width / values.shopItem.width) * 100}%`,
                      height: `${(values.shopItemGear.height / values.shopItem.height) * 100}%`,
                    }}
                    className="pointer-events-none absolute"
                  >
                    <img
                      src={atlas.getDataUrl(skin.key, inv) ?? ""}
                      alt=""
                      draggable={false}
                      className="block h-full w-full object-fill"
                    />
                  </div>
                  {!b.exists && (
                    <>
                      <img
                        src={atlas.getDataUrl("shop_item_lock", inv) ?? ""}
                        alt=""
                        draggable={false}
                        className="pointer-events-none absolute inset-0 block h-full w-full object-fill"
                      />
                      <ItemPriceOverlay
                        atlas={atlas}
                        prefix={b.diamond ? "d" : "b"}
                        price={b.price}
                        posX={renderItemPriceX(b.price)}
                        posY={b.diamond ? 0.5 : 0.6}
                        itemSize={values.shopItem.width}
                        digitW={values.textMoneyInItem.width}
                        digitH={values.textMoneyInItem.height}
                        invert={inv}
                      />
                    </>
                  )}
                  {selected && (
                    <img
                      src={atlas.getDataUrl("shop_item_select", inv) ?? ""}
                      alt=""
                      draggable={false}
                      className="pointer-events-none absolute inset-0 block h-full w-full object-fill"
                    />
                  )}
                </AtlasSprite>
              );
            })}

        {activeTab === 3 &&
          [0, 1, 2, 3, 4, 5].map((i) => {
            const rowX = values.shopItemPadding;
            const rowY =
              values.shopItemPositionYTab3 -
              i * (values.shopItemTab3.height + values.shopItemPadding);
            return (
              <AtlasSprite
                key={`tab3-${i}`}
                atlas={atlas}
                values={viewportItemsValues}
                stageHeight={values.shopItemsSize.height}
                region={`itemshop${i}_${loc}`}
                x={rowX}
                y={rowY}
                width={values.shopItemTab3.width}
                height={values.shopItemTab3.height}
                invert={inv}
                isButton
                pressScale={[0.985, 0.96]}
                playClickSound={false}
                boundsCheckOnRelease={false}
                onClick={() => handleClickTab3(i)}
              />
            );
          })}
      </div>

      {/* Table Borders & Top/Bottom Chrome */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_bg_top"
        x={topBarX}
        y={topBarY}
        width={values.shopTableTop.width}
        height={values.shopTableTop.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_bg_bottom"
        x={tableX}
        y={tableY}
        width={values.shopTableBottom.width}
        height={values.shopTableBottom.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_bg_bottom_left"
        x={tableX}
        y={wallBottomY}
        width={values.shopTableWall.width}
        height={values.shopItemsSize.height}
        invert={inv}
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_bg_bottom_right"
        x={rightWallX}
        y={wallBottomY}
        width={values.shopTableWall.width}
        height={values.shopItemsSize.height}
        invert={inv}
      />

      {/* Title */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={`shop_text_${loc}`}
        x={titleX}
        y={titleY}
        width={values.shopText.width}
        height={values.shopText.height}
        invert={inv}
      />

      {/* Tabs + Hitboxes + Active Underline Bar */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_tab_gear"
        x={tab1IconX}
        y={tab1IconY}
        width={values.shopTabGear.width}
        height={values.shopTabGear.height}
        invert={inv}
        isButton
        onClick={() => {
          setActiveTab(1);
          setScrollOffsetY(0);
        }}
        title="Gears"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_tab_brick"
        x={tab2IconX}
        y={tab2IconY}
        width={values.shopTabBrick.width}
        height={values.shopTabBrick.height}
        invert={inv}
        isButton
        onClick={() => {
          setActiveTab(2);
          setScrollOffsetY(0);
        }}
        title="Backgrounds"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_tab_shop"
        x={tab3IconX}
        y={tab3IconY}
        width={values.shopTabShop.width}
        height={values.shopTabShop.height}
        invert={inv}
        isButton
        onClick={() => setActiveTab(3)}
        title="Shop"
      />

      {/* Wide Tab Hitboxes */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={null}
        x={topBarX}
        y={topBarY}
        width={values.shopTab.width}
        height={values.shopTab.height}
        invert={inv}
        isButton
        onClick={() => {
          setActiveTab(1);
          setScrollOffsetY(0);
        }}
        title="Gears Tab"
      />
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={null}
        x={topBarX + values.shopTab.width}
        y={topBarY}
        width={values.shopTab.width}
        height={values.shopTab.height}
        invert={inv}
        isButton
        onClick={() => {
          setActiveTab(2);
          setScrollOffsetY(0);
        }}
        title="Backgrounds Tab"
      />
      <AtlasSprite
        atlas={atlas}
        values={values}
        region={null}
        x={topBarX + values.shopTab.width * 2}
        y={topBarY}
        width={values.shopTab.width}
        height={values.shopTab.height}
        invert={inv}
        isButton
        onClick={() => setActiveTab(3)}
        title="Offers Tab"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="black_back"
        x={selectorX}
        y={selectorY}
        width={values.shopTabSelector.width}
        height={values.shopTabSelector.height}
        invert={inv}
      />

      {/* Scroll Arrows (only visible if > 9 items on active grid tab) */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_scroll_button"
        x={btnUpX}
        y={btnUpY}
        width={values.shopScrollButton.width}
        height={values.shopScrollButton.height}
        invert={inv}
        visible={showUpBtn}
        isButton
        onClick={() => setScrollOffsetY((y) => Math.max(0, y - values.shopItem.height))}
        title="Scroll Up"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="shop_scroll_button"
        x={btnUpX}
        y={btnDownY}
        width={values.shopScrollButton.width}
        height={values.shopScrollButton.height}
        invert={inv}
        rotationDeg={180}
        visible={showDownBtn}
        isButton
        onClick={() => setScrollOffsetY((y) => Math.min(maxScroll, y + values.shopItem.height))}
        title="Scroll Down"
      />

      {/* Currency Footer */}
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

      {/* Bottom Home & Play buttons */}
      <AtlasSprite
        atlas={atlas}
        values={values}
        region="home"
        x={btnHomeX}
        y={btnHomeY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("MENU")}
        title="Home"
      />

      <AtlasSprite
        atlas={atlas}
        values={values}
        region="play"
        x={btnPlayX}
        y={btnHomeY}
        width={values.btnHome.width}
        height={values.btnHome.height}
        invert={inv}
        isButton
        onClick={() => onNavigate("GAME")}
        title="Play"
      />

      {pendingDialog && (
        <DialogScreen
          atlas={atlas}
          values={values}
          invert={inv}
          russian={russian}
          onYes={confirmPendingDialog}
          onNo={() => setPendingDialog(null)}
        />
      )}
    </div>
  );
};

/** Renders centered item price inside a `10.176 x 10.176` Shop tile matching `ItemGroup.setLock`. */
const ItemPriceOverlay: React.FC<{
  atlas: SlicedTextureAtlas;
  prefix: "b" | "d";
  price: number;
  posX: number;
  posY: number;
  itemSize: number;
  digitW: number;
  digitH: number;
  invert: boolean;
}> = ({ atlas, prefix, price, posX, posY, itemSize, digitW, digitH, invert }) => {
  const str = String(Math.max(0, Math.floor(price)));
  const step = digitW * 1.1;
  return (
    <>
      {str.split("").map((ch, idx) => (
        <img
          key={idx}
          src={atlas.getDataUrl(`${prefix}${ch}`, invert) ?? ""}
          alt=""
          draggable={false}
          style={{
            left: `${((posX + idx * step) / itemSize) * 100}%`,
            bottom: `${(posY / itemSize) * 100}%`,
            width: `${(digitW / itemSize) * 100}%`,
            height: `${(digitH / itemSize) * 100}%`,
          }}
          className="pointer-events-none absolute block object-fill"
        />
      ))}
    </>
  );
};
