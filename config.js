// Centralized artistic configuration for 圣诞快乐.
// Restored dreamy, luminous fairy-tale Christmas tree aesthetics on the optimized GPU pipeline.

export const DEFAULT_GREETING =
  "听说，信封里装不下一棵圣诞树。\n好在，我想到了别的办法。";

export const LEGACY_GREETINGS = [
  "如果星星可以许愿，\n那今晚的每一颗，都送给你。",
  "愿你的每个心愿，都有回音",
];

export function normalizeGreeting(message) {
  if (typeof message !== "string") return DEFAULT_GREETING;
  const trimmed = message.trim();
  if (!trimmed) return DEFAULT_GREETING;
  if (LEGACY_GREETINGS.includes(trimmed)) return DEFAULT_GREETING;
  return trimmed;
}

export const PALETTE = {
  skyDeep: 0x020611,
  midnightBlue: 0x071329,
  mistBlue: 0x102440,
  treeDeepGreen: 0x04372d,
  treeFirGreen: 0x16765d,
  champagneGold: 0xffe09a,
  warmIvory: 0xf4eddc,
  wineRed: 0xb81d33,
  coldSnow: 0xdce6f2,
  cnTextHex: "#F4EDDC",
  enTextHex: "#F4EDDC",
  enGlowHex: "#E8C890",
};

// 30.5-second narrative timeline (preserves exact current opening convergence 0..7s!)
export const TIMELINE = {
  duration: 30.5,
  stardustEnd: 3.0,
  treeFormStart: 3.0,
  treeFormEnd: 7.0,
  lightsIgniteEnd: 10.0,
  giftScatterStart: 10.0,
  giftScatterEnd: 15.8,
  fireworksStart: 10.2,
  fireworksEnd: 15.8,
  wishStarStart: 16.0,
  wishStarEnd: 19.95,
  cameraFrameStart: 20.0,
  cameraFrameEnd: 23.0,
  writingStart: 23.0,
  writingInkStart: 23.35,
  writingInkEnd: 25.85,
  line1Start: 26.7,
  line1Duration: 1.0,
  line2Start: 29.0,
  line2Duration: 1.0,
  treeResponseStart: 29.2,
  treeResponseEnd: 30.5,
  tableauStart: 30.5,
  tableauRotationSeconds: 150.0,
};

// Restored dreamy, radiant Bloom & luminous tree lighting (with quarter-res Bloom for speed)
export const LIGHTING = {
  toneMappingExposure: 1.04,
  bloomStrength: 0.27,
  bloomRadius: 0.28,
  bloomThreshold: 0.92,
  treeBrightness: 1.08,
  garlandBrightness: 1.18,
  starBrightness: 1.1,
  treeResponseBoost: 0.16,
};

// Retained natural 3-layer GPU snowfall (65% far, 30% mid, 5% near — cold white, zero Bloom)
export const SNOW_CONFIG = {
  far: {
    count: 117,
    sizeMinPx: 0.65,
    sizeMaxPx: 1.3,
    opacityMin: 0.16,
    opacityMax: 0.35,
    speedMin: 0.13,
    speedMax: 0.24,
    color: 0xdce6f2,
  },
  mid: {
    count: 54,
    sizeMinPx: 1.3,
    sizeMaxPx: 2.6,
    opacityMin: 0.30,
    opacityMax: 0.56,
    speedMin: 0.28,
    speedMax: 0.50,
    color: 0xdce6f2,
  },
  near: {
    count: 9,
    sizeMinPx: 3.2,
    sizeMaxPx: 5.4,
    opacityMin: 0.14,
    opacityMax: 0.28,
    speedMin: 0.52,
    speedMax: 0.84,
    color: 0xdce6f2,
  },
  windStrength: 0.22,
  speedMultiplier: 1.0,
  densityMultiplier: 1.0,
};

export const UI_CONFIG = {
  desktopIdleHideMs: 2400,
  mobileIdleHideMs: 3400,
  desktopWakeDistancePx: 54,
};
