import { DEFAULT_GREETING, PALETTE, TIMELINE } from "./config.js";

// Original calligraphic pen paths (baseline y = 0). Pre-sampled once at startup with fountain-pen pacing.
const script = {
  M: [
    67,
    "M-10 -22 C-25 -12 -13 -3 1 -22 S19 -60 18 -46 C17 -32 9 3 1 2 C-8 1 21 -40 32 -48 C38 -52 31 -10 29 -2 C34 -16 49 -46 58 -51 C66 -55 41 14 67 -9",
  ],
  e: [23, "M0 -9 C19 -13 17 -28 8 -21 C-3 -13 0 14 23 -9"],
  r: [
    24,
    "M0 -9 Q10 -22 9 -24 C7 -31 2 -20 13 -21 Q20 -22 18 -18 C10 1 16 3 24 -9",
  ],
  y: [
    29,
    "M0 -9 Q10 -32 8 -19 C5 -4 5 11 23 -20 L22 -22 C21 9 15 34 5 28 C-4 22 20 5 29 -9",
  ],
  C: [
    49,
    "M37 -31 C54 -45 43 -65 17 -44 C-10 -21 -1 21 33 -4 C60 -23 21 -12 14 1",
  ],
  h: [
    32,
    "M0 -9 C26 -30 21 -66 13 -45 C9 -36 6 -12 4 0 C10 -13 28 -37 23 -12 C21 1 25 3 32 -9",
  ],
  i: [16, "M0 -9 Q14 -34 8 -15 C5 -3 8 5 16 -9", "M11 -31 l.3 -1.4"],
  s: [23, "M0 -9 Q15 -30 12 -23 C7 -18 24 -6 11 -1 C3 2 0 -5 5 -4 Q16 0 23 -9"],
  t: [18, "M0 -9 L13 -37 C8 -22 1 15 18 -9", "M-1 -24 Q16 -26 23 -25"],
  m: [
    46,
    "M0 -9 C11 -31 9 -18 5 0 C18 -30 26 -28 20 -1 C30 -25 42 -31 37 -12 Q34 8 46 -9",
  ],
  a: [
    30,
    "M0 -9 C10 -30 24 -22 17 -17 C13 -33 -5 -3 7 0 Q13 2 21 -21 C19 -10 18 6 30 -9",
  ],
  " ": [24],
};

const ease = (x) => {
  x = Math.max(0, Math.min(1, x));
  return x * x * (3 - 2 * x);
};
const easeOutCubic = (x) => {
  x = Math.max(0, Math.min(1, x));
  return 1 - (1 - x) ** 3;
};

// Pre-compute weighted fountain-pen rhythm: subtly slower on sharp turns/strokes, fluid on straight glides
function strokes() {
  const points = [];
  let x = 0,
    len = 0,
    minX = Infinity,
    maxX = -Infinity,
    minY = Infinity,
    maxY = -Infinity;
  for (const char of "Merry Christmas") {
    const [width, ...paths] = script[char];
    for (const path of paths) {
      const el = document.createElementNS("http://www.w3.org/2000/svg", "path");
      el.setAttribute("d", path);
      const L = el.getTotalLength(),
        n = Math.ceil(L / 1.45);
      for (let j = 0; j <= n; j++) {
        const pt = el.getPointAtLength((L * j) / n),
          prev = points.at(-1),
          prev2 = points.length >= 2 ? points[points.length - 2] : null;
        const a = x + pt.x - 0.24 * pt.y,
          b = pt.y - 0.027 * x;
        if (a < minX) minX = a;
        if (a > maxX) maxX = a;
        if (b < minY) minY = b;
        if (b > maxY) maxY = b;
        const d = prev ? Math.hypot(a - prev.x, b - prev.y) : 0;
        if (j === 0 && d > 2) {
          // Natural brief lift pause between disconnected pen lifts (e.g. 'y' -> 'C', dot on 'i', cross on 't')
          len += Math.min(26, d * 0.62);
        } else if (prev && prev2 && d > 0.01) {
          // Curvature-aware pen pacing: slightly more time cost through tight curves
          const v1x = prev.x - prev2.x,
            v1y = prev.y - prev2.y;
          const v2x = a - prev.x,
            v2y = b - prev.y;
          const m1 = Math.hypot(v1x, v1y) || 1;
          const m2 = d;
          const dot = Math.max(-1, Math.min(1, (v1x * v2x + v1y * v2y) / (m1 * m2)));
          const turnWeight = 1 + 0.55 * (1 - dot);
          len += d * turnWeight;
        } else {
          len += d;
        }
        points.push({
          x: a,
          y: b,
          l: len,
          w:
            1.08 +
            2.12 *
              ease(0.13 + (0.8 * (b - (prev?.y ?? b))) / Math.max(0.01, d)),
        });
      }
    }
    x += width;
  }
  return { points, len, width: x + 21, minX, maxX, minY, maxY };
}

// High-performance incremental cached calligraphy + pre-baked Regular Songti serif renderer.
// Keeps crisp native DPR independent of 3D dynamic resolution scaling & 0.00ms redraw once settled!
export function starWriting() {
  const canvas = document.createElement("canvas");
  canvas.id = "tree-writing";
  canvas.style.cssText =
    "position:fixed;inset:0;pointer-events:none;width:100%;height:100%;z-index:1";
  canvas.setAttribute("aria-hidden", "true");
  document.body.append(canvas);
  const ctx = canvas.getContext("2d"),
    { points, len, width, minX, maxX, minY, maxY } = strokes();

  const inkCanvas = document.createElement("canvas");
  const inkCtx = inkCanvas.getContext("2d");

  const cnCache = [
    { crisp: document.createElement("canvas"), soft: document.createElement("canvas") },
    { crisp: document.createElement("canvas"), soft: document.createElement("canvas") },
  ];

  let visible = false;
  let layoutKey = "";
  let drawnIndex = 0;
  let settledKey = "";
  let cachedLayout = null;
  const resultObj = {
    textBounds: { minX: 0.5, minY: 0.35, maxX: 0.94, maxY: 0.72 },
    textProtect: 0,
  };

  function rebuildLayout(W, H, dpr, slim, activeGreeting) {
    const span = slim
      ? Math.min(W * 0.78, H * 0.44)
      : Math.min(W * 0.382, H * 1.12);
    const scale = span / width;
    // Desktop text center at ~72% width (within 71%-73% spec)
    const cx = slim ? W * 0.5 : W * 0.722;
    const x0 = cx - span / 2 + 16 * scale;
    const base = slim ? H * 0.724 : H * 0.442 + 16 * scale;
    const descenderY = base + maxY * scale;
    const ascenderY = base + minY * scale;

    const pad = Math.max(16, Math.round(span * 0.032));
    const inkLeft = Math.floor(x0 + minX * scale) - pad;
    const inkTop = Math.floor(base + minY * scale) - pad;
    const inkW = Math.ceil((maxX - minX) * scale) + pad * 2;
    const inkH = Math.ceil((maxY - minY) * scale) + pad * 2;
    inkCanvas.width = Math.max(1, Math.round(inkW * dpr));
    inkCanvas.height = Math.max(1, Math.round(inkH * dpr));
    inkCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    inkCtx.clearRect(0, 0, inkW, inkH);
    drawnIndex = 0;

    const rawLines = activeGreeting.split(/\r?\n/).filter((l) => l.trim() !== "");
    const lines = rawLines.slice(0, 2);
    if (lines.length === 1 && Array.from(lines[0]).length > 20) {
      const chars = Array.from(lines[0]);
      const mid = Math.ceil(chars.length / 2);
      lines.splice(0, 1, chars.slice(0, mid).join(""), chars.slice(mid).join(""));
    }

    const maxLineW = slim ? W * 0.88 : Math.min(W * 0.43, (W * 0.94 - cx) * 2);
    const maxChars = Math.max(
      1,
      ...lines.map((line) => Math.min(20, Array.from(line).length)),
    );
    // Scale proportionally to canvas width (no low CSS-px cap that shrinks 1080p/4K exports)
    const desktopRefFs = Math.max(18, W * 0.0225);
    const mobileRefFs = Math.max(15, W * 0.052);
    // Generous refined letter spacing & line height for delicate literary poise
    const spacingRatio = slim ? 0.095 : 0.13;
    const fitFs = maxLineW / (maxChars * (1 + spacingRatio) + 0.35);
    const fs = Math.min(slim ? mobileRefFs : desktopRefFs, fitFs);
    const letterSpace = fs * spacingRatio;
    const lineHeight = fs * (slim ? 1.82 : 1.92);

    const gapFromEn = slim
      ? Math.max(22, H * 0.034)
      : Math.max(32, H * 0.044);
    const line1Y = descenderY + gapFromEn + fs * 0.85;
    const bottomSafe = slim ? Math.max(40, H * 0.072) : Math.max(34, H * 0.042);
    const lastLineY = line1Y + (lines.length - 1) * lineHeight;
    const shiftUp =
      lastLineY > H - bottomSafe ? lastLineY - (H - bottomSafe) : 0;

    // Regular weight Songti / Source Han Serif SC / Noto Serif SC
    const fontStr =
      '400 ' +
      fs.toFixed(1) +
      'px "Source Han Serif SC","Noto Serif SC","Songti SC","STSong","SimSun","NSimSun",serif';
    const boxW = Math.ceil(maxLineW + fs * 2.4);
    const boxH = Math.ceil(fs * 2.4 + fs * 0.9);
    const baseInBox = Math.round(boxH * 0.64);
    const fxScale = Math.max(1, fs / 26);

    lines.forEach((rawLine, idx) => {
      const line = Array.from(rawLine).slice(0, 20).join("");
      const pair = cnCache[idx];
      for (const isSoft of [false, true]) {
        const c = isSoft ? pair.soft : pair.crisp;
        c.width = Math.max(1, Math.round(boxW * dpr));
        c.height = Math.max(1, Math.round(boxH * dpr));
        const g = c.getContext("2d");
        g.setTransform(dpr, 0, 0, dpr, 0, 0);
        g.clearRect(0, 0, boxW, boxH);
        g.font = fontStr;
        g.textAlign = "center";
        g.textBaseline = "alphabetic";
        g.fillStyle = PALETTE.cnTextHex;
        if ("letterSpacing" in g) g.letterSpacing = letterSpace.toFixed(2) + "px";
        if (isSoft && "filter" in g) {
          g.filter = `blur(${(3.6 * fxScale).toFixed(1)}px)`;
        } else {
          g.shadowColor = "rgba(2, 6, 17, 0.72)";
          g.shadowBlur = 6 * dpr * fxScale;
          g.shadowOffsetY = 1 * dpr * fxScale;
        }
        g.fillText(line, boxW / 2, baseInBox);
        g.filter = "none";
      }
    });

    const halfBlockW = Math.max(span * 0.54, maxLineW * 0.52);
    const blockTop = Math.max(0, ascenderY - shiftUp - fs * 0.6);
    const blockBottom = Math.min(H, lastLineY - shiftUp + fs * 0.95);
    resultObj.textBounds.minX = Math.max(0, (cx - halfBlockW) / W);
    resultObj.textBounds.minY = Math.max(0, blockTop / H);
    resultObj.textBounds.maxX = Math.min(1, (cx + halfBlockW) / W);
    resultObj.textBounds.maxY = Math.min(1, blockBottom / H);

    cachedLayout = {
      span,
      scale,
      cx,
      x0,
      base,
      inkLeft,
      inkTop,
      inkW,
      inkH,
      lines,
      fs,
      line1Y,
      shiftUp,
      lineHeight,
      boxW,
      boxH,
      baseInBox,
    };
  }

  function stampInkRange(fromIdx, toIdx, L) {
    if (toIdx <= fromIdx) return;
    inkCtx.save();
    inkCtx.translate(L.x0 - L.inkLeft, L.base - L.inkTop);
    inkCtx.scale(L.scale, L.scale);

    // Whisper-soft champagne rim behind warm ivory ink (fast, crisp calligraphy)
    inkCtx.fillStyle = "rgba(232, 200, 144, 0.14)";
    inkCtx.beginPath();
    for (let j = fromIdx; j < toIdx; j++) {
      const a = points[j],
        r = Math.max(0.6 / L.scale, a.w * 0.54) + 1.35 / L.scale;
      inkCtx.moveTo(a.x + r, a.y);
      inkCtx.arc(a.x, a.y, r, 0, Math.PI * 2);
    }
    inkCtx.fill();

    inkCtx.fillStyle = PALETTE.enTextHex;
    inkCtx.beginPath();
    for (let j = fromIdx; j < toIdx; j++) {
      const a = points[j],
        r = Math.max(0.6 / L.scale, a.w * 0.54);
      inkCtx.moveTo(a.x + r, a.y);
      inkCtx.arc(a.x, a.y, r, 0, Math.PI * 2);
    }
    inkCtx.fill();
    inkCtx.restore();
  }

  const writeStart = TIMELINE.writingStart;
  const inkStart = TIMELINE.writingInkStart;
  const inkDur = TIMELINE.writingInkEnd - inkStart;
  const settleTime = TIMELINE.line2Start + TIMELINE.line2Duration + 0.08;

  return (t, origin, slim, greeting) => {
    if (t < writeStart) {
      if (visible) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        visible = false;
        settledKey = "";
      }
      resultObj.textProtect = 0;
      return resultObj;
    }

    const [ew, eh] = (canvas.dataset.exportSize || "").split(",").map(Number);
    const W = ew || innerWidth,
      H = eh || innerHeight,
      dpr = ew ? 1 : Math.min(2, devicePixelRatio || 1);
    const activeGreeting =
      typeof greeting === "string" && greeting.trim()
        ? greeting.trim()
        : DEFAULT_GREETING;

    const key = `${W}|${H}|${dpr}|${slim ? 1 : 0}|${activeGreeting}`;
    if (key !== layoutKey) {
      layoutKey = key;
      settledKey = "";
      const cw = Math.round(W * dpr),
        ch = Math.round(H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      rebuildLayout(W, H, dpr, slim, activeGreeting);
    }

    resultObj.textProtect = ease((t - inkStart) / 1.8);

    if (t >= settleTime && settledKey === key && visible) {
      return resultObj;
    }

    const L = cachedLayout;
    const ox = ew ? (origin.x / Math.max(1, innerWidth)) * W : origin.x;
    const oy = eh ? (origin.y / Math.max(1, innerHeight)) * H : origin.y;
    const pathPoint = (time) => {
      const rawF = (time - inkStart) / inkDur;
      if (rawF < 0) {
        const p = ease((time - writeStart) / (inkStart - writeStart)),
          q = 1 - p;
        return {
          x:
            ox * q +
            (L.x0 + points[0].x * L.scale) * p +
            W * (slim ? 0.04 : 0.042) * Math.sin(Math.PI * p),
          y:
            oy * q +
            (L.base + points[0].y * L.scale) * p -
            H * (slim ? 0.03 : 0.055) * Math.sin(Math.PI * p),
          index: 0,
        };
      }
      if (rawF >= 1) {
        const last = points[points.length - 1];
        return {
          x: L.x0 + L.scale * last.x,
          y: L.base + L.scale * last.y,
          index: points.length,
        };
      }
      // Subtle gentle ease-in/out on overall pen rhythm
      const f = rawF * 0.84 + ease(rawF) * 0.16;
      const u = f * len;
      let lo = 0,
        hi = points.length - 1;
      while (hi - lo > 1) {
        const mid = (lo + hi) >> 1;
        if (points[mid].l > u) hi = mid;
        else lo = mid;
      }
      const a = points[lo],
        b = points[hi],
        v = (u - a.l) / Math.max(0.0001, b.l - a.l);
      return {
        x: L.x0 + L.scale * (a.x + v * (b.x - a.x)),
        y: L.base + L.scale * (a.y + v * (b.y - a.y)),
        index: hi,
      };
    };

    const tip = pathPoint(t);

    if (tip.index < drawnIndex) {
      inkCtx.clearRect(0, 0, L.inkW, L.inkH);
      drawnIndex = 0;
    }
    if (tip.index > drawnIndex) {
      stampInkRange(drawnIndex, tip.index, L);
      drawnIndex = tip.index;
    }

    visible = true;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    if (drawnIndex > 0) {
      ctx.globalAlpha = 0.96;
      ctx.drawImage(inkCanvas, L.inkLeft, L.inkTop, L.inkW, L.inkH);
      ctx.globalAlpha = 1;
    }

    // Refined fountain-pen starlight nib — naturally extinguishes at 25.85..26.25s before 0.8s quiet pause
    if (t < TIMELINE.writingInkEnd + 0.42) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const shine =
        ease((t - writeStart) / 0.16) *
        (1 - ease((t - TIMELINE.writingInkEnd) / 0.38));
      const size = Math.max(7, Math.min(L.span * 0.025, W * 0.012));
      for (let j = 1; j < 28; j++) {
        const k = j / 28,
          at = t - k * (t < inkStart ? 0.18 : 0.11);
        if (at < writeStart) continue;
        const p = pathPoint(at);
        ctx.fillStyle = "#E8C890";
        ctx.globalAlpha =
          shine * (1 - k) * (0.38 + 0.24 * Math.sin(j * 11 + t * 30));
        ctx.beginPath();
        ctx.arc(
          p.x + size * k * 0.36 * Math.cos(j * 3.72),
          p.y + size * k * 0.50 * Math.sin(j * 2.36),
          0.4 + 0.82 * (1 - k),
          0,
          Math.PI * 2,
        );
        ctx.fill();
      }
      ctx.translate(tip.x, tip.y);
      ctx.globalAlpha = shine;
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 1.65);
      g.addColorStop(0, "#FFF6E3");
      g.addColorStop(0.26, "rgba(232, 200, 144, 0.46)");
      g.addColorStop(1, "rgba(232, 200, 144, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(-2 * size, -2 * size, 4 * size, 4 * size);
      ctx.fillStyle = "#FFF8EB";
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(-1.15, 0);
        ctx.lineTo(0, size * (0.9 + 0.15 * Math.sin(16 * t)));
        ctx.lineTo(1.15, 0);
        ctx.fill();
      }
      ctx.restore();
    }

    // Two independent Chinese lines: Line 1 (1.0s fade) -> 1.3s quiet pause -> Line 2 (1.0s fade)
    if (t >= TIMELINE.line1Start) {
      L.lines.forEach((_, idx) => {
        const startT = idx === 0 ? TIMELINE.line1Start : TIMELINE.line2Start;
        const dur = idx === 0 ? TIMELINE.line1Duration : TIMELINE.line2Duration;
        if (t < startT) return;
        const p = easeOutCubic((t - startT) / dur);
        const yOffset = (1 - p) * (L.fs * 0.24);
        const drawX = L.cx - L.boxW / 2;
        const drawY =
          L.line1Y - L.shiftUp + idx * L.lineHeight - L.baseInBox + yOffset;
        const pair = cnCache[idx];
        if (p < 0.98) {
          ctx.globalAlpha = (1 - p) * p * 1.45;
          ctx.drawImage(pair.soft, drawX, drawY, L.boxW, L.boxH);
        }
        ctx.globalAlpha = p * 0.96;
        ctx.drawImage(pair.crisp, drawX, drawY, L.boxW, L.boxH);
      });
      ctx.globalAlpha = 1;
    }

    if (t >= settleTime) settledKey = key;
    return resultObj;
  };
}
