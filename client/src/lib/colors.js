/* Extract a small, usable palette from artwork so the interface can shift
   colour with the song. Failures (CORS, offline, unsupported canvas) fall back
   to a deterministic palette derived from the track artwork URL. */

const CACHE_LIMIT = 80;
const cache = new Map();

const FALLBACKS = [
  { a: [212, 255, 58], b: [143, 188, 255] },
  { a: [255, 138, 92], b: [255, 92, 158] },
  { a: [116, 214, 255], b: [158, 130, 255] },
  { a: [255, 196, 112], b: [244, 114, 182] },
  { a: [126, 240, 196], b: [96, 165, 250] },
  { a: [255, 122, 162], b: [168, 130, 255] },
  { a: [190, 242, 100], b: [56, 189, 248] },
  { a: [244, 164, 255], b: [129, 140, 248] },
];

function hashString(value = "") {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function luma([r, g, b]) {
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function rgbToHsl([r, g, b]) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const delta = max - min;
  let h = 0;
  if (delta) {
    if (max === rn) h = ((gn - bn) / delta) % 6;
    else if (max === gn) h = (bn - rn) / delta + 2;
    else h = (rn - gn) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return [h, s, l];
}

function hslToRgb([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let rgb;
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  return rgb.map((channel) => Math.round((channel + m) * 255));
}

function distance(a, b) {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

/* Lift dark colours and tame blown-out ones so they read on a near-black UI. */
function screenColor(rgb) {
  const [h, s, l] = rgbToHsl(rgb);
  const lifted = hslToRgb([h, clamp(s, 0.32, 0.92), clamp(l, 0.48, 0.72)]);
  if (luma(lifted) < 128) {
    return lifted.map((channel) => Math.round(channel + (255 - channel) * 0.16));
  }
  return lifted;
}

function rotate(rgb, degrees) {
  const [h, s, l] = rgbToHsl(rgb);
  return hslToRgb([(h + degrees + 360) % 360, clamp(s, 0.35, 0.9), clamp(l, 0.5, 0.7)]);
}

function toHex(rgb) {
  return `#${rgb.map((channel) => clamp(Math.round(channel), 0, 255).toString(16).padStart(2, "0")).join("")}`;
}

function makePalette(a, b) {
  const first = screenColor(a);
  const second =
    distance(first, b) > 60 ? screenColor(b) : rotate(first, 42);
  return {
    a: first.join(" "),
    b: second.join(" "),
    accent: toHex(first),
    ink: luma(first) > 150 ? "#0b0c04" : "#ffffff",
  };
}

export function fallbackPalette(seed = "") {
  return makePalette(...Object.values(FALLBACKS[hashString(seed) % FALLBACKS.length]));
}

function bucketPixels(data) {
  const buckets = new Map();
  for (let i = 0; i < data.length; i += 16) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const alpha = data[i + 3];
    if (alpha < 180) continue;
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    if (max < 42 || min > 238) continue;
    if (max - min < 16) continue;

    const key = `${r >> 5}-${g >> 5}-${b >> 5}`;
    const entry = buckets.get(key) || { r: 0, g: 0, b: 0, count: 0, score: 0 };
    entry.r += r;
    entry.g += g;
    entry.b += b;
    entry.count += 1;
    entry.score += 1 + (max - min) / 255;
    buckets.set(key, entry);
  }

  return [...buckets.values()]
    .map((entry) => ({
      rgb: [entry.r / entry.count, entry.g / entry.count, entry.b / entry.count],
      score: entry.score,
    }))
    .sort((left, right) => right.score - left.score)
    .slice(0, 12);
}

async function analyze(url) {
  const image = new Image();
  image.crossOrigin = "anonymous";
  image.decoding = "async";
  image.referrerPolicy = "no-referrer";

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error("Artwork could not be loaded"));
    image.src = url;
  });

  const size = 42;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(image, 0, 0, size, size);

  const candidates = bucketPixels(context.getImageData(0, 0, size, size).data);
  if (!candidates.length) throw new Error("No colour found");

  const first = candidates[0].rgb;
  const second = candidates.find((item) => distance(item.rgb, first) > 78)?.rgb;
  return makePalette(first, second || rotate(first, 45));
}

export async function paletteFromArtwork(url, seed = url || "") {
  if (!url) return fallbackPalette(seed);
  if (cache.has(url)) return cache.get(url);

  const fallback = fallbackPalette(seed || url);
  try {
    const palette = await analyze(url);
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(url, palette);
    return palette;
  } catch {
    if (cache.size >= CACHE_LIMIT) cache.delete(cache.keys().next().value);
    cache.set(url, fallback);
    return fallback;
  }
}

export function applyPalette(palette) {
  const root = document.documentElement;
  if (!palette) {
    root.style.removeProperty("--dyn-a");
    root.style.removeProperty("--dyn-b");
    root.style.removeProperty("--dyn-accent");
    root.style.removeProperty("--dyn-ink");
    return;
  }
  root.style.setProperty("--dyn-a", palette.a);
  root.style.setProperty("--dyn-b", palette.b);
  root.style.setProperty("--dyn-accent", palette.accent);
  root.style.setProperty("--dyn-ink", palette.ink);
}
