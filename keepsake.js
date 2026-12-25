import { encode } from "./frames.js";
import { TIMELINE } from "./config.js";

export const brand = {
  name: "圣诞快乐",
  address: "",
  enabled: false,
};

export function count(event) {
  try {
    const k = "tree.stats." + event;
    localStorage.setItem(k, String((Number(localStorage.getItem(k)) || 0) + 1));
  } catch {}
}

export function installCTA(recipient) {
  if (!recipient) return () => {};
  const link = document.createElement("a");
  link.textContent = "我也想制作一棵  ›";
  link.rel = "noreferrer";
  const url = new URL(location.href);
  url.hash = "";
  url.search = "?create=1";
  link.href = url.href;
  link.style.cssText =
    "position:fixed;left:50%;bottom:max(12px,env(safe-area-inset-bottom));transform:translateX(-50%);z-index:14;color:#f1e6d0;font:12px system-ui;letter-spacing:1.2px;text-align:center;text-decoration:none;white-space:nowrap;padding:7px 16px;background:#071225cc;border:1px solid #e8c88c48;border-radius:25px;backdrop-filter:blur(8px);transition:opacity .75s ease;opacity:0;pointer-events:none";
  link.onclick = () => count("remake-click");
  document.body.append(link);
  link.inert = true;
  let shown = false;
  return (t) => {
    if (t >= TIMELINE.duration - 0.5 && !shown) {
      shown = true;
      link.inert = false;
      link.style.opacity = "0.78";
      link.style.pointerEvents = "auto";
    }
  };
}

export let job = null;
export async function record({
  source,
  seconds,
  map,
  pause,
  seek,
  draft,
  notify,
  quality,
  resize,
  score,
}) {
  if (job) throw Error("正在生成");
  if (!window.VideoEncoder || !window.VideoFrame)
    throw Error("浏览器不支持逐帧导出，请用新版 Safari 或 Chrome");
  const portrait = innerHeight > innerWidth,
    width = portrait ? quality : (quality * 16) / 9,
    height = portrait ? (quality * 16) / 9 : quality;
  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const ctx = out.getContext("2d", { alpha: false });
  pause(true);
  try {
    seek(0);
    const blob = await encode({
      out,
      source,
      score,
      seconds,
      map,
      notify,
      install: (v) => {
        job = v;
        if (v) resize(width, height);
      },
      paint(canvas, t) {
        if (canvas.width !== width || canvas.height !== height)
          throw Error("渲染尺寸不足");
        ctx.drawImage(canvas, 0, 0);
        const writing = document.getElementById("tree-writing");
        if (writing && t >= TIMELINE.writingStart) ctx.drawImage(writing, 0, 0);
        drawIntro(ctx, t, draft);
      },
    });
    count("export");
    return new File(
      [blob],
      "圣诞快乐-" + (quality === 2160 ? "4K" : quality + "p") + ".mp4",
      { type: "video/mp4" },
    );
  } catch (e) {
    console.warn(e.message);
    throw Error(
      document.hidden
        ? "生成已中断，请保持页面打开"
        : quality > 720
          ? "生成失败，请降低清晰度再试"
          : "生成失败，请用新版 Safari 或 Chrome",
    );
  } finally {
    job = null;
    resize();
    out.width = out.height = 1;
    seek(0);
    pause(false);
  }
}

function drawIntro(ctx, t, draft) {
  if (t >= 3.2 || (!draft?.to && !draft?.from)) return;
  const { width: w, height: h } = ctx.canvas;
  const size = Math.min(w * 0.04, h * 0.038);
  ctx.save();
  ctx.textAlign = "center";
  ctx.fillStyle = "#f1e6d0";
  ctx.shadowColor = "#020510";
  ctx.shadowBlur = 8;
  ctx.globalAlpha = Math.min(1, (3.2 - t) / 0.65);
  ctx.font =
    '400 ' +
    size +
    'px Georgia,"Source Han Serif SC","Noto Serif SC","Songti SC",serif';
  ctx.fillText(
    "✧  致 " + (draft.to || "你") + "  ✧",
    w / 2,
    h * 0.11,
    w * 0.88,
  );
  ctx.font = size * 0.76 + "px system-ui";
  ctx.fillText(
    (draft.from || "有人") + " 为你点亮了这棵圣诞树",
    w / 2,
    h * 0.11 + size * 1.45,
    w * 0.88,
  );
  ctx.restore();
}
