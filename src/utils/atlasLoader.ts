import { UI_COLORS } from "../core/designTokens";

export interface AtlasPageMeta {
  file: string;
  size?: [number, number];
  format?: string;
  filter?: [string, string];
  repeat?: string;
}

export interface AtlasRegionMeta {
  name: string;
  page: string;
  rotate: boolean;
  rotateDeg: number;
  x: number;
  y: number;
  width: number;
  height: number;
  origWidth: number;
  origHeight: number;
  offsetX: number;
  offsetY: number;
  index: number;
}

export interface ParsedAtlasData {
  pages: AtlasPageMeta[];
  regions: AtlasRegionMeta[];
  byName: Map<string, AtlasRegionMeta>;
}

/**
 * Pure parser for libGDX TexturePacker `.atlas` files (`data.atlas` multi-page format).
 * Handles multi-page headers, region metadata (`rotate`, `xy`, `size`, `orig`, `offset`, `index`),
 * and works cleanly in both Node tests and browser runtimes.
 */
export function parseLibGdxAtlas(rawText: string): ParsedAtlasData {
  const lines = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const pages: AtlasPageMeta[] = [];
  const regions: AtlasRegionMeta[] = [];
  const byName = new Map<string, AtlasRegionMeta>();

  let currentPage: AtlasPageMeta | null = null;
  let expectingPageHeader = true;
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (trimmed === "") {
      expectingPageHeader = true;
      i += 1;
      continue;
    }

    // Start of a new page block
    if (
      expectingPageHeader ||
      (!rawLine.startsWith(" ") && !rawLine.startsWith("\t") && !trimmed.includes(":") && /\.(png|jpg|jpeg|webp)$/i.test(trimmed))
    ) {
      currentPage = { file: trimmed };
      pages.push(currentPage);
      expectingPageHeader = false;
      i += 1;

      while (i < lines.length) {
        const nextLine = lines[i];
        const nextTrim = nextLine.trim();
        if (nextTrim === "") {
          expectingPageHeader = true;
          i += 1;
          break;
        }
        const colonIdx = nextTrim.indexOf(":");
        if (colonIdx === -1) {
          break;
        }
        const key = nextTrim.slice(0, colonIdx).trim();
        const val = nextTrim.slice(colonIdx + 1).trim();
        if (key === "size") {
          const [w, h] = val.split(",").map((s) => Number(s.trim()));
          currentPage.size = [w, h];
        } else if (key === "format") {
          currentPage.format = val;
        } else if (key === "filter") {
          const [f1, f2] = val.split(",").map((s) => s.trim());
          currentPage.filter = [f1 ?? "Linear", f2 ?? "Linear"];
        } else if (key === "repeat") {
          currentPage.repeat = val;
        }
        i += 1;
      }
      continue;
    }

    // Region block
    if (currentPage && !rawLine.startsWith(" ") && !rawLine.startsWith("\t")) {
      const regionName = trimmed;
      const meta: AtlasRegionMeta = {
        name: regionName,
        page: currentPage.file,
        rotate: false,
        rotateDeg: 0,
        x: 0,
        y: 0,
        width: 0,
        height: 0,
        origWidth: 0,
        origHeight: 0,
        offsetX: 0,
        offsetY: 0,
        index: -1,
      };
      i += 1;

      while (i < lines.length) {
        const propLine = lines[i];
        if (!propLine.startsWith(" ") && !propLine.startsWith("\t")) {
          break;
        }
        const propTrim = propLine.trim();
        const colonIdx = propTrim.indexOf(":");
        if (colonIdx !== -1) {
          const key = propTrim.slice(0, colonIdx).trim();
          const val = propTrim.slice(colonIdx + 1).trim();
          if (key === "rotate") {
            if (val === "true") {
              meta.rotate = true;
              meta.rotateDeg = 90;
            } else if (val === "false") {
              meta.rotate = false;
              meta.rotateDeg = 0;
            } else {
              const deg = Number(val);
              meta.rotate = deg !== 0;
              meta.rotateDeg = Number.isFinite(deg) ? deg : 0;
            }
          } else if (key === "xy") {
            const [x, y] = val.split(",").map((s) => Number(s.trim()));
            meta.x = x;
            meta.y = y;
          } else if (key === "size") {
            const [w, h] = val.split(",").map((s) => Number(s.trim()));
            meta.width = w;
            meta.height = h;
          } else if (key === "orig") {
            const [ow, oh] = val.split(",").map((s) => Number(s.trim()));
            meta.origWidth = ow;
            meta.origHeight = oh;
          } else if (key === "offset") {
            const [ox, oy] = val.split(",").map((s) => Number(s.trim()));
            meta.offsetX = ox;
            meta.offsetY = oy;
          } else if (key === "index") {
            meta.index = Number(val);
          }
        }
        i += 1;
      }

      if (meta.origWidth === 0) meta.origWidth = meta.width;
      if (meta.origHeight === 0) meta.origHeight = meta.height;

      regions.push(meta);
      byName.set(meta.name, meta);
      continue;
    }

    i += 1;
  }

  return { pages, regions, byName };
}

export class SlicedTextureAtlas {
  public readonly parsed: ParsedAtlasData;
  private readonly pages = new Map<string, HTMLImageElement>();
  private readonly normalCanvasCache = new Map<string, HTMLCanvasElement>();
  private readonly invertedCanvasCache = new Map<string, HTMLCanvasElement>();
  private readonly normalUrlCache = new Map<string, string>();
  private readonly invertedUrlCache = new Map<string, string>();

  constructor(parsed: ParsedAtlasData, pageImages: Map<string, HTMLImageElement>) {
    this.parsed = parsed;
    this.pages = pageImages;
  }

  public hasRegion(name: string): boolean {
    return this.parsed.byName.has(name);
  }

  public getRegionMeta(name: string): AtlasRegionMeta | undefined {
    return this.parsed.byName.get(name);
  }

  public listRegionNames(): string[] {
    return this.parsed.regions.map((r) => r.name);
  }

  /**
   * Returns a sliced `HTMLCanvasElement` for the given libGDX atlas region.
   * When `invert === true`, runs exact pixel-level RGB inversion matching `texColor.rgb = 1.0 - texColor.rgb`.
   */
  public getCanvas(name: string, invert = false): HTMLCanvasElement | null {
    const cache = invert ? this.invertedCanvasCache : this.normalCanvasCache;
    const hit = cache.get(name);
    if (hit) return hit;

    const baseCanvas = this.getOrSliceNormalCanvas(name);
    if (!baseCanvas) return null;

    if (!invert) return baseCanvas;

    const invCanvas = document.createElement("canvas");
    invCanvas.width = baseCanvas.width;
    invCanvas.height = baseCanvas.height;
    const invCtx = invCanvas.getContext("2d", { willReadFrequently: true });
    if (!invCtx) return baseCanvas;

    invCtx.drawImage(baseCanvas, 0, 0);
    const imgData = invCtx.getImageData(0, 0, invCanvas.width, invCanvas.height);
    const data = imgData.data;
    for (let p = 0; p < data.length; p += 4) {
      data[p] = 255 - data[p];
      data[p + 1] = 255 - data[p + 1];
      data[p + 2] = 255 - data[p + 2];
      // Preserve alpha `data[p + 3]`
    }
    invCtx.putImageData(imgData, 0, 0);
    this.invertedCanvasCache.set(name, invCanvas);
    return invCanvas;
  }

  /** Lazily caches a PNG data URL for DOM sprite rendering (`<img>`). */
  public getDataUrl(name: string, invert = false): string | null {
    const cache = invert ? this.invertedUrlCache : this.normalUrlCache;
    const hit = cache.get(name);
    if (hit) return hit;

    const canvas = this.getCanvas(name, invert);
    if (!canvas) return null;

    const url = canvas.toDataURL("image/png");
    cache.set(name, url);
    return url;
  }

  private getOrSliceNormalCanvas(name: string): HTMLCanvasElement | null {
    const cached = this.normalCanvasCache.get(name);
    if (cached) return cached;

    const meta = this.parsed.byName.get(name);
    if (!meta) return null;
    const img = this.pages.get(meta.page);
    if (!img) return null;

    const canvas = document.createElement("canvas");
    canvas.width = meta.origWidth;
    canvas.height = meta.origHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    ctx.imageSmoothingEnabled = true;

    const srcW = meta.rotate ? meta.height : meta.width;
    const srcH = meta.rotate ? meta.width : meta.height;
    // libGDX `offset` is measured from bottom-left of `orig`; convert to canvas top-left draw coords
    const destX = meta.offsetX;
    const destY = meta.origHeight - meta.offsetY - meta.height;

    if (!meta.rotate) {
      ctx.drawImage(img, meta.x, meta.y, srcW, srcH, destX, destY, meta.width, meta.height);
    } else {
      ctx.save();
      ctx.translate(destX + meta.width / 2, destY + meta.height / 2);
      ctx.rotate((-meta.rotateDeg * Math.PI) / 180);
      ctx.drawImage(img, meta.x, meta.y, srcW, srcH, -srcW / 2, -srcH / 2, srcW, srcH);
      ctx.restore();
    }

    if (name === "back_white" || name === "gear_black") {
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = name === "back_white" ? UI_COLORS.primaryCanvas : UI_COLORS.primaryInk;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
    }
    this.normalCanvasCache.set(name, canvas);
    return canvas;
  }
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load atlas page image: ${src}`));
    img.src = src;
  });
}

let atlasPromise: Promise<SlicedTextureAtlas> | null = null;

/**
 * Loads the unpacked 1080p libGDX texture atlas (`data.atlas` + `data.png` + `data2.png`)
 * from `./assets/original/data/1080p/` once and shares it across Canvas and React screens.
 */
export function loadOriginalAtlas(): Promise<SlicedTextureAtlas> {
  if (atlasPromise) return atlasPromise;

  const baseDir = `${import.meta.env.BASE_URL}assets/original/data/1080p/`;
  atlasPromise = (async () => {
    const res = await fetch(`${baseDir}data.atlas`);
    if (!res.ok) {
      throw new Error(`Failed to fetch data.atlas (${res.status})`);
    }
    const text = await res.text();
    const parsed = parseLibGdxAtlas(text);

    const pageEntries = await Promise.all(
      parsed.pages.map(async (page) => {
        const img = await loadImageElement(`${baseDir}${page.file}`);
        return [page.file, img] as const;
      })
    );
    const pageImages = new Map<string, HTMLImageElement>(pageEntries);
    return new SlicedTextureAtlas(parsed, pageImages);
  })();

  return atlasPromise;
}
