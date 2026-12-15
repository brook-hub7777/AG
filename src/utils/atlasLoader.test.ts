import fs from "node:fs";
import { describe, expect, it } from "vitest";
import { ORIGINAL_AUDIO_FILES } from "../core/sounds";
import { parseLibGdxAtlas } from "./atlasLoader";

const ORIGINAL_DIR_URL = new URL("../../public/assets/original/", import.meta.url);

const EXPECTED_135_REGIONS = [
  // Gameplay entities & backgrounds (24)
  "gear_black",
  "gear_blue",
  "gear_fiolet",
  "gear_yellow",
  "gear_red",
  "gear_green",
  "gear_grey",
  "brick_blue",
  "brick_fiolet",
  "brick_red",
  "brick_gold",
  "brick_green",
  "brick",
  "brick_grey",
  "back_white",
  "back_grey",
  "back_blue",
  "back_fiolet",
  "back_blue_dark",
  "back_yellow",
  "back_red",
  "back_orange",
  "back_green",
  "black_back",
  // Digits & currency signs (34)
  ...Array.from({ length: 10 }, (_, i) => `_${i}`),
  ...Array.from({ length: 10 }, (_, i) => `b${i}`),
  "b+",
  "b-",
  ...Array.from({ length: 10 }, (_, i) => `d${i}`),
  "d+",
  "d-",
  // Menu, HUD, Pause, Tutorial, Medals (31)
  "logo",
  "back_pause",
  "pause",
  "play",
  "play_big",
  "home",
  "home_short",
  "scores",
  "shop",
  "leaderboard",
  "share",
  "rate_en",
  "rate_ru",
  "sound_on",
  "sound_off",
  "invert",
  "score_on",
  "score_off",
  "rotate_on",
  "rotate_off",
  "music_on",
  "music_off",
  "warning",
  "help1",
  "help2",
  "finger",
  "finger_left",
  "tap",
  "tap_left",
  "medal_none",
  "medal_bronze",
  "medal_silver",
  "medal_gold",
  // Localized Cards, Dialogs, Bonus & Shop Chrome (46)
  "game_over_en",
  "game_over_ru",
  "scores_text_en",
  "scores_text_ru",
  "best_text_en",
  "best_text_ru",
  "scores_table_en",
  "scores_table_ru",
  "buy_back",
  "text_buy_en",
  "text_buy_ru",
  "btn_yes_en",
  "btn_yes_ru",
  "btn_no_en",
  "btn_no_ru",
  "text_daily_bonus_en",
  "text_daily_bonus_ru",
  "btn_get_en",
  "btn_get_ru",
  "shop_text_en",
  "shop_text_ru",
  "shop_bg_top",
  "shop_bg_bottom",
  "shop_bg_bottom_left",
  "shop_bg_bottom_right",
  "shop_scroll_button",
  "shop_tab_gear",
  "shop_tab_brick",
  "shop_tab_shop",
  "shop_item_back",
  "shop_item_lock",
  "shop_item_select",
  ...Array.from({ length: 6 }, (_, i) => `itemshop${i}_en`),
  ...Array.from({ length: 6 }, (_, i) => `itemshop${i}_ru`),
];

describe("Original APK Assets & libGDX Atlas Loader", () => {
  it("parses all 135 regions across both 1080p atlas pages cleanly", () => {
    expect(EXPECTED_135_REGIONS).toHaveLength(135);

    const atlasPath = new URL("data/1080p/data.atlas", ORIGINAL_DIR_URL);
    expect(fs.existsSync(atlasPath)).toBe(true);

    const raw = fs.readFileSync(atlasPath, "utf8");
    const parsed = parseLibGdxAtlas(raw);

    expect(parsed.pages.map((p) => p.file)).toEqual(["data.png", "data2.png"]);
    expect(parsed.regions).toHaveLength(135);

    for (const page of parsed.pages) {
      const pagePath = new URL(`data/1080p/${page.file}`, ORIGINAL_DIR_URL);
      expect(fs.existsSync(pagePath)).toBe(true);
      expect(fs.statSync(pagePath).size).toBeGreaterThan(100_000);
    }

    for (const regionName of EXPECTED_135_REGIONS) {
      const reg = parsed.byName.get(regionName);
      expect(reg, `Missing atlas region: ${regionName}`).toBeDefined();
      expect(reg!.width).toBeGreaterThan(0);
      expect(reg!.height).toBeGreaterThan(0);
    }
  });

  it("includes all four extracted .ogg sound effect files on disk", () => {
    for (const [key, relPath] of Object.entries(ORIGINAL_AUDIO_FILES)) {
      const cleanRel = relPath.replace(/^assets\/original\//, "");
      const fullPath = new URL(cleanRel, ORIGINAL_DIR_URL);
      expect(fs.existsSync(fullPath), `Missing audio asset ${key}: ${fullPath.href}`).toBe(true);
      expect(fs.statSync(fullPath).size).toBeGreaterThan(1000);
    }
  });
});
