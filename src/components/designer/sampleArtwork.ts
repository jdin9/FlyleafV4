/**
 * Built-in sample artwork so the designer is usable before anything is uploaded.
 * It's for trying things out only: print-quality checks are skipped for it.
 */
import type { Artwork } from "./types";

const WIDTH = 4800;
const HEIGHT = 2400;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1b0a10"/>
      <stop offset="0.45" stop-color="#5c1a28"/>
      <stop offset="0.75" stop-color="#b8603f"/>
      <stop offset="1" stop-color="#e2b36d"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#fbe3b0"/>
      <stop offset="1" stop-color="#fbe3b0" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${WIDTH}" height="${HEIGHT}" fill="url(#sky)"/>
  <circle cx="2700" cy="1500" r="700" fill="url(#sun)"/>
  <circle cx="2700" cy="1500" r="230" fill="#f6d79a"/>
  <path d="M0 1700 L600 1350 L1100 1600 L1700 1150 L2300 1550 L2900 1250 L3500 1600 L4100 1300 L4800 1550 L4800 2400 L0 2400 Z" fill="#3d1220"/>
  <path d="M0 1950 L700 1700 L1400 1900 L2100 1650 L2800 1950 L3600 1700 L4800 1900 L4800 2400 L0 2400 Z" fill="#250910"/>
  <path d="M0 2200 L900 2050 L1800 2200 L2700 2080 L3600 2220 L4800 2100 L4800 2400 L0 2400 Z" fill="#12050a"/>
</svg>`;

const SAMPLE_URL = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export const SAMPLE_ARTWORK: Artwork = {
  url: SAMPLE_URL,
  previewUrl: SAMPLE_URL,
  widthPx: WIDTH,
  heightPx: HEIGHT,
  name: "Sample artwork",
  isSample: true,
  storagePath: null,
};
