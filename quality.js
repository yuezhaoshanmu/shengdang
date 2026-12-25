// Adaptive 3-tier quality manager following visual-integrity-first priority:
// 1. Lower post-processing (Bloom) resolution first
// 2. Lower water detail
// 3. Lower 3D internal render pixel budget (typography canvas always stays crisp native DPR)
// 4. Lower non-core background details & distant gift/dust counts
// 5. Only as a last resort trim inner filler tree particles (always preserving full lush silhouette & garland!)

export const TIERS = {
  high: {
    name: "high",
    desktopMaxDpr: 1.5,
    mobileMaxDpr: 1.25,
    pixelBudget: 2_100_000,
    bloomEnabled: true,
    bloomScale: 0.25,
    treeRatio: 1.0, // Full restored original particle density (~248k points)
    filigreeRatio: 1.0,
    giftRatio: 1.0, // Full restored original 360 boxes + 190 balls = 550 gifts
    cometRatio: 1.0, // Full restored original 42k stardust & comet trails
    fireworkRatio: 1.0, // Full restored lush Hanabi bursts
    snowRatio: 1.0,
    waterDetail: 1.0,
    bgQuality: 1.0,
  },
  medium: {
    name: "medium",
    desktopMaxDpr: 1.15,
    mobileMaxDpr: 1.0,
    pixelBudget: 1_320_000,
    bloomEnabled: true,
    bloomScale: 0.18,
    treeRatio: 0.86, // Keeps 100% of boughs, lace, garland, jewels & most inner core
    filigreeRatio: 0.72,
    giftRatio: 0.82,
    cometRatio: 0.72,
    fireworkRatio: 0.78,
    snowRatio: 0.85,
    waterDetail: 0.7,
    bgQuality: 0.75,
  },
  low: {
    name: "low",
    desktopMaxDpr: 0.95,
    mobileMaxDpr: 0.85,
    pixelBudget: 880_000,
    bloomEnabled: false, // Direct ACES render (built-in shader glow halos stay bright)
    bloomScale: 0.16,
    treeRatio: 0.64,
    filigreeRatio: 0.4,
    giftRatio: 0.62,
    cometRatio: 0.48,
    fireworkRatio: 0.58,
    snowRatio: 0.68,
    waterDetail: 0.5,
    bgQuality: 0.4,
  },
};

const ORDER = ["low", "medium", "high"];

export function createQualityController(onChange) {
  const forced = new URLSearchParams(location.search).get("quality");
  const isLocked = forced === "high" || forced === "medium" || forced === "low";

  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || 4;
  let index = isLocked
    ? ORDER.indexOf(forced)
    : cores <= 2 || mem <= 2
      ? 1
      : 2;

  let emaMs = 16.6;
  let badSec = 0;
  let goodSec = 0;
  let cooldown = 1.8;

  function current() {
    return TIERS[ORDER[index]];
  }

  function setTier(newIndex) {
    if (newIndex === index) return;
    index = newIndex;
    badSec = 0;
    goodSec = 0;
    cooldown = 2.2;
    onChange?.(current());
  }

  return {
    get tier() {
      return current();
    },
    resetCooldown(sec = 1.5) {
      badSec = 0;
      goodSec = 0;
      cooldown = Math.max(cooldown, sec);
    },
    computeRenderSize(viewW, viewH, nativeDpr) {
      const cfg = current();
      const mobile = viewW < 640;
      const cap = mobile ? cfg.mobileMaxDpr : cfg.desktopMaxDpr;
      let dpr = Math.min(nativeDpr || 1, cap);
      const rawPixels = viewW * dpr * (viewH * dpr);
      if (rawPixels > cfg.pixelBudget) {
        dpr *= Math.sqrt(cfg.pixelBudget / rawPixels);
      }
      dpr = Math.max(0.65, dpr);
      return {
        dpr,
        width: Math.max(1, Math.round(viewW * dpr)),
        height: Math.max(1, Math.round(viewH * dpr)),
        bloomWidth: Math.max(16, Math.round(viewW * dpr * cfg.bloomScale)),
        bloomHeight: Math.max(16, Math.round(viewH * dpr * cfg.bloomScale)),
      };
    },
    sample(rawDtSec, paused) {
      if (isLocked || paused || rawDtSec <= 0 || rawDtSec > 0.5) return;
      const ms = rawDtSec * 1000;
      const alpha = 1 - Math.exp(-rawDtSec * 4.5);
      emaMs += (ms - emaMs) * alpha;
      if (cooldown > 0) {
        cooldown -= rawDtSec;
        return;
      }

      const downThreshold = index === 2 ? 25.0 : 33.5;
      const upThreshold = index === 0 ? 18.5 : 16.0;

      if (emaMs > downThreshold && index > 0) {
        badSec += rawDtSec;
        goodSec = Math.max(0, goodSec - rawDtSec * 2);
        if (badSec >= 2.6) setTier(index - 1);
      } else if (emaMs < upThreshold && index < 2) {
        goodSec += rawDtSec;
        badSec = Math.max(0, badSec - rawDtSec * 2);
        if (goodSec >= 9.0) setTier(index + 1);
      } else {
        badSec = Math.max(0, badSec - rawDtSec);
        goodSec = Math.max(0, goodSec - rawDtSec);
      }
    },
  };
}
