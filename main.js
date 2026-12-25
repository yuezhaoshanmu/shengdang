import { job, record, installCTA, count } from "./keepsake.js";
import { unseal } from "./private-link.js";
import { postcard } from "./postcard.js";
import {
  readCard,
  makeLink,
  onDownload,
  offline,
  fallback,
  migrateStoredGreeting,
} from "./delivery.js";
import { duration } from "./flight.js";
import { flurries } from "./snowfall.js";
import { fireworks } from "./fireworks.js";
import * as T from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { solstice } from "./solstice.js";
import { album } from "./album.js";
import { gesture } from "./team.js";
import { gestureGate } from "./gestureGate.js";
import { LIGHTING, PALETTE, TIMELINE, UI_CONFIG } from "./config.js";
import { createQualityController } from "./quality.js";
import { recordVisit } from "./visit.js";

migrateStoredGreeting();
recordVisit();

let initial = readCard();
if (!offline && location.hash.startsWith("#c=")) {
  const prompt = document.createElement("dialog");
  prompt.style.cssText =
    "background:#071225;color:#f5f0e4;border:1px solid #e8c88c44;border-radius:18px;padding:24px";
  prompt.textContent = "正在拆开贺卡…";
  document.body.append(prompt);
  prompt.showModal();
  try {
    initial = readCard(await unseal(location.hash));
    if (!initial) throw Error();
    prompt.remove();
  } catch {
    prompt.textContent = "贺卡已过期、链接不完整或网络暂时不可用。 ";
    const retry = document.createElement("button");
    retry.textContent = "重试";
    retry.onclick = () => location.reload();
    prompt.append(retry);
    const home = document.createElement("a");
    home.href = location.pathname;
    home.textContent = " 自己制作";
    home.style.color = "inherit";
    prompt.append(home);
    await new Promise(() => {});
  }
}
const tickCTA = installCTA(!!initial);

// Optimized WebGL pipeline:
// - ACESFilmicToneMapping + SRGBColorSpace
// - No redundant double-MSAA on HalfFloat EffectComposer (eliminates ~15ms/frame MSAA resolve!)
// - Quarter-resolution selective UnrealBloomPass (or direct ACES render on Low tier)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(41, 1, 0.04, 120),
  renderer = new T.WebGLRenderer({
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: "high-performance",
  });
renderer.outputColorSpace = T.SRGBColorSpace;
renderer.toneMapping = T.ACESFilmicToneMapping;
renderer.toneMappingExposure = LIGHTING.toneMappingExposure;
renderer.setClearColor(PALETTE.skyDeep);
renderer.info.autoReset = false;
document.body.append(renderer.domElement);

const composerTarget = new T.WebGLRenderTarget(640, 480, {
  type: T.HalfFloatType,
  samples: 0,
});
const fx = new EffectComposer(renderer, composerTarget);
fx.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(
  new T.Vector2(160, 120),
  LIGHTING.bloomStrength,
  LIGHTING.bloomRadius,
  LIGHTING.bloomThreshold,
);
fx.addPass(bloomPass);
fx.addPass(new OutputPass());

let renderDpr = 1;
let renderHeight = 1080;

const quality = createQualityController(() => {
  if (!job) resize();
});

function resize(width, height) {
  if (width && height) {
    renderer.setPixelRatio(1);
    renderer.setSize(width, height, false);
    fx.setSize(width, height);
    bloomPass.setSize(
      Math.max(16, Math.round(width * 0.25)),
      Math.max(16, Math.round(height * 0.25)),
    );
    renderDpr = 1;
    renderHeight = height;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    const layer = document.getElementById("tree-writing");
    if (layer) layer.dataset.exportSize = width + "," + height;
    return;
  }
  const layer = document.getElementById("tree-writing");
  if (layer) delete layer.dataset.exportSize;
  const w = innerWidth,
    h = innerHeight;
  const sz = quality.computeRenderSize(w, h, devicePixelRatio || 1);
  renderDpr = sz.dpr;
  renderHeight = sz.height;
  renderer.setPixelRatio(sz.dpr);
  renderer.setSize(w, h);
  fx.setSize(sz.width, sz.height);
  // Keep Bloom strictly at quarter/fifth resolution (never full-res!)
  bloomPass.setSize(sz.bloomWidth, sz.bloomHeight);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
resize();
onresize = () => {
  if (!job) {
    quality.resetCooldown(1.2);
    resize();
  }
};

const sky = fireworks(camera),
  snowing = flurries(scene),
  celebrate = solstice(scene, camera, renderer);

// Pre-compile all WebGL shaders up front so ornaments/gifts/fireworks never hitch on first reveal
{
  const hiddenObjs = [];
  scene.traverse((obj) => {
    if (!obj.visible) {
      hiddenObjs.push(obj);
      obj.visible = true;
    }
  });
  renderer.compile(scene, camera);
  for (const obj of hiddenObjs) obj.visible = false;
}

const $ = (id) => document.getElementById(id);
const seekEl = $("seek");
const hintEl = $("hint");
const pauseEl = $("pause");
const handsEl = $("hands");
const camEl = $("cam");

let greeting = fallback,
  paused = false,
  t = 0,
  idleTime = 0,
  yaw = 0,
  pitch = 0,
  zoom = 1,
  last = performance.now(),
  audio;

function pause(v) {
  paused = v;
  pauseEl.textContent = v ? "▷ 继续" : "Ⅱ 定格";
}
pauseEl.onclick = () => {
  pause(!paused);
  bumpUI();
};
$("replay").onclick = () => {
  seek(0);
  pause(false);
  bumpUI();
};
$("tools").onclick = () => {
  document.body.classList.toggle("tools-open");
  bumpUI();
};

const isMobileViewport = () => innerWidth < 640;

let idleTimer = null;
let pointerOverControls = false;
let scrubbingSeek = false;
let idleAnchorX = null;
let idleAnchorY = null;

function isUiProtected() {
  if (pointerOverControls || scrubbingSeek) return true;
  if (document.querySelector("dialog[open]")) return true;
  if (document.body.classList.contains("tools-open")) return true;
  const sharePanel = document.getElementById("pc-share");
  if (sharePanel && !sharePanel.hidden) return true;
  const active = document.activeElement;
  if (
    active &&
    ["INPUT", "TEXTAREA", "SELECT"].includes(active.tagName) &&
    active.id !== "seek"
  ) {
    return true;
  }
  return false;
}

function scheduleUiHide() {
  clearTimeout(idleTimer);
  const delay = isMobileViewport()
    ? UI_CONFIG.mobileIdleHideMs
    : UI_CONFIG.desktopIdleHideMs;
  idleTimer = setTimeout(() => {
    if (!isUiProtected()) {
      document.body.classList.add("ui-idle");
      idleAnchorX = idleAnchorY = null;
    }
  }, delay);
}

function bumpUI() {
  if (document.body.classList.contains("ui-idle")) {
    document.body.classList.remove("ui-idle");
  }
  idleAnchorX = idleAnchorY = null;
  scheduleUiHide();
}

for (const sel of ["aside", "footer", "#tools", "#share-sound"]) {
  const el = document.querySelector(sel);
  if (!el) continue;
  el.addEventListener("pointerenter", () => {
    pointerOverControls = true;
    document.body.classList.remove("ui-idle");
    clearTimeout(idleTimer);
  });
  el.addEventListener("pointerleave", () => {
    pointerOverControls = false;
    scheduleUiHide();
  });
}
seekEl.addEventListener("pointerdown", () => {
  scrubbingSeek = true;
  document.body.classList.remove("ui-idle");
});
addEventListener("pointerup", () => {
  if (scrubbingSeek) {
    scrubbingSeek = false;
    scheduleUiHide();
  }
});
// Prevent tiny accidental mouse bumps from waking the entire control bar while immersed
addEventListener("pointermove", (e) => {
  if (e.pointerType === "touch") return;
  if (document.body.classList.contains("ui-idle")) {
    if (idleAnchorX === null) {
      idleAnchorX = e.clientX;
      idleAnchorY = e.clientY;
      return;
    }
    const dist = Math.hypot(e.clientX - idleAnchorX, e.clientY - idleAnchorY);
    if (dist >= (UI_CONFIG.desktopWakeDistancePx || 54)) {
      bumpUI();
    }
  } else {
    scheduleUiHide();
  }
});
addEventListener("wheel", () => bumpUI(), { passive: true });
scheduleUiHide();

canvasExit();
function canvasExit() {
  let lastTap = -Infinity;
  renderer.domElement.addEventListener("touchend", () => {
    const now = performance.now();
    if (now - lastTap < 330) {
      document.body.classList.remove("clean");
      bumpUI();
    }
    lastTap = now;
  });
}
$("hide").onclick = () => {
  document.body.classList.toggle("clean");
  document.body.classList.remove("tools-open");
};

let resume = false;
function open(index) {
  if ($("card").open) return;
  const pic = memories.photo(index);
  if (!pic) return;
  resume = !paused;
  pause(true);
  $("pic").src = pic.toDataURL("image/jpeg", 0.95);
  $("words").textContent = greeting;
  $("card").showModal();
}
$("closeCard").onclick = () => $("card").close();
$("card").onclose = () => {
  pause(!resume);
  bumpUI();
};

function seek(n) {
  t = T.MathUtils.clamp(n, 0, duration);
  idleTime = 0;
  zoom = 1;
  yaw = pitch = 0;
  if (t === 0) sky.clearManual();
  quality.resetCooldown(1.0);
}
seekEl.oninput = (e) => {
  seek(+e.target.value);
  bumpUI();
};
document.querySelectorAll("[data-t]").forEach(
  (b) =>
    (b.onclick = () => {
      seek(+b.dataset.t);
      pause(false);
      bumpUI();
    }),
);
onkeydown = (e) => {
  if (job || document.querySelector("dialog[open]")) return;
  bumpUI();
  if (e.code === "KeyH") $("hide").click();
  if (e.code === "Space") {
    e.preventDefault();
    pause(!paused);
  }
  if (e.code === "KeyR") {
    seek(0);
    pause(false);
  }
};

let drag,
  canvas = renderer.domElement;
canvas.onpointerdown = (e) => {
  drag = [e.clientX, e.clientY, yaw, pitch, e.pointerType];
  canvas.setPointerCapture(e.pointerId);
};
canvas.onpointermove = (e) => {
  if (drag) {
    yaw = drag[2] + (drag[0] - e.clientX) * 0.006;
    pitch = T.MathUtils.clamp(
      drag[3] + (e.clientY - drag[1]) * 0.005,
      -0.15,
      1,
    );
  }
};
canvas.onpointerup = (e) => {
  if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 6) {
    if (canOpen()) {
      const i = memories.pick(e.clientX, e.clientY);
      if (i >= 0) {
        open(i);
        drag = null;
        return;
      }
    }
    if (drag[4] === "touch") {
      if (document.body.classList.contains("ui-idle")) {
        bumpUI();
      } else {
        document.body.classList.add("ui-idle");
        document.body.classList.remove("tools-open");
        clearTimeout(idleTimer);
      }
    } else {
      bumpUI();
      sky.launch(t + idleTime, e.clientX, e.clientY);
      if (paused) pause(false);
    }
  }
  drag = null;
};
canvas.onwheel = (e) =>
  (zoom = T.MathUtils.clamp(zoom * Math.exp(0.001 * e.deltaY), 0.15, 2.1));

let soundMutedByUser = false;

function syncSoundUI() {
  const playing = audio?.state === "running";
  $("sound").textContent = playing ? "♫ 静音" : "♫ 配乐";
  $("share-sound").textContent = playing ? "♫ 静音" : "♫ 开启配乐";
  document.body.classList.toggle("sound-playing", playing);
}

function ensureAudioContext() {
  if (!audio) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audio = new Ctx();
    audio.onstatechange = () => {
      syncSoundUI();
      if (audio.state === "running") {
        removeAutoUnlock();
        scheduleUiHide();
      }
    };
  }
  return audio;
}

function removeAutoUnlock() {
  for (const evt of ["pointerdown", "touchstart", "keydown", "click"]) {
    window.removeEventListener(evt, unlockAutoSound, true);
  }
}

async function unlockAutoSound(e) {
  if (soundMutedByUser) {
    removeAutoUnlock();
    return;
  }
  if (e?.target?.closest?.("#sound, #share-sound")) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state !== "running") await ctx.resume();
    syncSoundUI();
    if (ctx.state === "running") {
      removeAutoUnlock();
      music();
      scheduleUiHide();
    }
  } catch {}
}

async function startAutoSound() {
  if (soundMutedByUser) return;
  const ctx = ensureAudioContext();
  if (!ctx) return;
  try {
    if (ctx.state !== "running") await ctx.resume();
  } catch {}
  syncSoundUI();
  if (ctx.state === "running") {
    music();
    scheduleUiHide();
  } else {
    for (const evt of ["pointerdown", "touchstart", "keydown", "click"]) {
      window.addEventListener(evt, unlockAutoSound, {
        capture: true,
        passive: true,
      });
    }
  }
}

async function toggleSound() {
  const ctx = ensureAudioContext();
  if (!ctx) return;
  if (ctx.state === "running") {
    soundMutedByUser = true;
    removeAutoUnlock();
    await ctx.suspend();
    syncSoundUI();
    return;
  }
  soundMutedByUser = false;
  await ctx.resume();
  syncSoundUI();
  if (ctx.state === "running") {
    removeAutoUnlock();
    music();
    scheduleUiHide();
  }
}
$("sound").onclick = toggleSound;
$("share-sound").onclick = toggleSound;
startAutoSound();

function music() {
  if (!paused && !soundMutedByUser && audio?.state === "running")
    score(audio, t + idleTime);
}

let cameraEpoch = 0;
function stopHands(label = "开启手势") {
  cameraEpoch++;
  handsEl.disabled = false;
  camEl.srcObject?.getTracks().forEach((track) => track.stop());
  camEl.srcObject = null;
  handsEl.textContent = label;
  gate = gestureGate();
}
addEventListener("pagehide", () => stopHands());
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (camEl.srcObject || handsEl.disabled)
      stopHands("手势已暂停 · 重新开启");
  } else {
    last = performance.now();
    quality.resetCooldown(1.2);
    if (!soundMutedByUser && audio?.state === "suspended") {
      audio.resume().then(syncSoundUI).catch(() => {});
    }
  }
});

// Lazy hand-tracking AI: NEVER loads or runs until user explicitly clicks "开启手势".
let detector,
  gate = gestureGate(),
  stamp = 0;
handsEl.onclick = async () => {
  if (camEl.srcObject) return stopHands();
  if (!navigator.mediaDevices?.getUserMedia)
    return stopHands("请用系统浏览器打开 HTTPS");
  const request = ++cameraEpoch;
  handsEl.disabled = true;
  handsEl.textContent = "正在准备手势…";
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: "user",
        width: { ideal: 640 },
        height: { ideal: 480 },
      },
      audio: false,
    });
    if (request !== cameraEpoch) {
      stream.getTracks().forEach((tr) => tr.stop());
      return;
    }
    camEl.srcObject = stream;
    stream.getVideoTracks()[0].onended = () =>
      request === cameraEpoch && stopHands("摄像头中断 · 重试");
    await camEl.play();
    if (request !== cameraEpoch) return;
    handsEl.textContent = "正在加载识别模型…";
    const { HandLandmarker, FilesetResolver } =
      await import("@mediapipe/tasks-vision");
    detector ??= await HandLandmarker.createFromOptions(
      await FilesetResolver.forVisionTasks("."),
      {
        baseOptions: { modelAssetPath: "./hand.task" },
        runningMode: "VIDEO",
        numHands: 2,
      },
    );
    if (request !== cameraEpoch || !camEl.srcObject) return;
    handsEl.textContent = "关闭手势";
  } catch (e) {
    if (request !== cameraEpoch) return;
    console.error(e);
    stopHands(
      e.name === "NotAllowedError"
        ? "请允许相机权限 · 重试"
        : camEl.srcObject
          ? "模型加载失败 · 重试"
          : "相机不可用 · 重试",
    );
  } finally {
    if (request === cameraEpoch) handsEl.disabled = false;
  }
};

function hands(now) {
  if (
    !detector ||
    handsEl.disabled ||
    !camEl.srcObject ||
    !camEl.videoWidth ||
    camEl.readyState < 2 ||
    now - stamp < 90
  )
    return;
  stamp = now;
  let points;
  try {
    points = detector.detectForVideo(camEl, now).landmarks;
  } catch (e) {
    console.error(e);
    stopHands("识别中断 · 重试");
    return;
  }
  const list = points.map(gesture);
  const state =
    list.filter((x) => x === "open").length === 2
      ? "stop"
      : list.includes("pinch")
        ? "gift"
        : "";
  const action = gate(state, now);
  if (!action || document.querySelector("dialog[open]")) return;
  if (action === "stop") pause(!paused);
  else if (canOpen()) open();
  else {
    const tip = points[list.indexOf("pinch")][8];
    sky.launch(t + idleTime, (1 - tip.x) * innerWidth, tip.y * innerHeight);
    if (paused) pause(false);
  }
}

const memories = album(scene, camera);

let current = initial ?? { from: "", to: "", message: fallback, photos: [] };
async function onPreview(data) {
  if (data.photos.length) {
    if (!(await memories.load(data.photos))) throw Error("无法读取回忆照片");
  } else memories.set([]);
  current = { ...data, message: data.message?.trim() || fallback };
  greeting = current.message;
  $("mode").hidden = !data.photos.length;
  $("mode").textContent = "隐藏回忆";
  document.body.classList.remove("tools-open");
  seek(0);
  pause(false);
  last = performance.now();
}

const card = postcard({
  onRecord: (draft, notify, qualityChoice) => {
    stopHands();
    return record({
      seconds: duration,
      quality: qualityChoice,
      resize,
      map: (x) => x,
      score,
      pause,
      seek,
      draft,
      notify,
    });
  },
  initial,
  makeLink: (d) => makeLink({ ...d }),
  onPreview,
  onDownload: (d) => onDownload({ ...d }),
});
$("wish").onclick = () => {
  card.edit(current);
  document.body.classList.remove("ui-idle");
};
if (offline) {
  handsEl.hidden = true;
  $("wish").hidden = true;
}

$("mode").hidden = true;
if (initial) {
  try {
    await onPreview(initial);
  } catch {
    await onPreview({ ...initial, photos: [] });
  }
  document.body.classList.add("share-mode");
}
if (initial || new URLSearchParams(location.search).has("pure"))
  document.body.classList.add("clean");

const canOpen = () => memories.active();
$("mode").onclick = () => {
  $("mode").textContent = memories.toggle() ? "隐藏回忆" : "显示回忆";
};
$("photo").onchange = async (e) => {
  const files = Array.from(e.target.files);
  e.target.value = "";
  if (await memories.load(files)) {
    $("mode").hidden = false;
    current.photos = files.slice(0, 12);
    seek(10.4);
    pause(false);
    document.body.classList.remove("tools-open");
    $("mode").textContent = "隐藏回忆";
  } else if (files.length) alert("没能读取照片，请尝试 JPG 或 PNG。");
};

// Cached DOM states to eliminate 60Hz layout/paint thrashing
let lastSnowDrop = null;
let lastHintText = "";
let lastSeekStr = "";
let lastFinalePure = false;
const perfStats = {
  calls: 0,
  triangles: 0,
  points: 0,
  geometries: 0,
  textures: 0,
  tier: "high",
};
window.__PERF__ = perfStats;

// Single global requestAnimationFrame loop
function frame(now) {
  requestAnimationFrame(frame);
  if (document.hidden && !job) {
    last = now;
    return;
  }
  if (!job && camEl.srcObject) hands(now);

  // True active elapsed time drives master timeline (never slows down on low-FPS devices),
  // while physics step physDt is capped independently to avoid burst catch-up spikes.
  const rawDt = Math.max(0, Math.min(0.5, (now - last) / 1000));
  last = now;

  let physDt = 0;
  if (job) {
    t = job.time();
    idleTime = 0;
    physDt = 1 / 24;
  } else if (!paused) {
    quality.sample(rawDt, false);
    physDt = Math.min(0.05, rawDt);
    if (t < duration) {
      t = Math.min(duration, t + rawDt);
    } else {
      t = duration;
      idleTime += rawDt;
    }
  }
  const clock = t + idleTime;
  const tier = quality.tier;

  music();

  // Only update DOM inputs/text when values genuinely change
  const seekStr = t.toFixed(2);
  if (seekStr !== lastSeekStr && !scrubbingSeek) {
    lastSeekStr = seekStr;
    seekEl.value = seekStr;
  }
  const finalePure = t >= TIMELINE.writingStart - 0.2;
  if (finalePure !== lastFinalePure) {
    lastFinalePure = finalePure;
    document.body.classList.toggle("finale-pure", finalePure);
    // Keep screen clean automatically as handwriting & final greeting begin
    if (finalePure && !isUiProtected()) {
      document.body.classList.add("ui-idle");
      idleAnchorX = idleAnchorY = null;
    }
  }

  const info = celebrate(t, {
    yaw,
    pitch,
    zoom,
    greeting,
    idleTime,
    snowDrop: lastSnowDrop,
    tier,
    renderDpr,
    renderHeight,
  });
  card.tick(t);
  memories.tick(t, yaw);
  sky.tick(clock, tier.fireworkRatio, renderHeight);
  lastSnowDrop = snowing(t, paused ? 0 : physDt, {
    clock,
    treeAssembled: info.treeAssembled,
    wishPos: info.wishPos,
    textBounds: info.textState?.textBounds,
    textProtect: info.textState?.textProtect ?? 0,
    responseGlow: info.responseGlow,
    snowRatio: tier.snowRatio,
    renderDpr,
  });

  const mobile = innerWidth < 620;
  const nextHint =
    camEl.srcObject && !handsEl.disabled
      ? paused
        ? "放下再张开双掌继续"
        : canOpen()
          ? "捏合看照片 · 双掌定格"
          : "捏合放烟花 · 双掌定格"
      : paused
        ? mobile
          ? "已定格 · 滑动环视"
          : "已定格 · 拖动环视 · 滚轮穿行"
        : canOpen()
          ? camEl.srcObject
            ? "点照片或捏合看回忆 · 双掌定格"
            : "点照片放大 · 拖动环视"
          : mobile
            ? "滑动环视 · 轻触显隐控制"
            : "拖动环视 · 点击放烟花 · 空格定格";
  if (nextHint !== lastHintText) {
    lastHintText = nextHint;
    hintEl.textContent = nextHint;
  }

  renderer.info.reset();
  if (tier.bloomEnabled || job) {
    fx.render();
  } else {
    renderer.render(scene, camera);
  }

  perfStats.calls = renderer.info.render.calls;
  perfStats.triangles = renderer.info.render.triangles;
  perfStats.points = renderer.info.render.points;
  perfStats.geometries = renderer.info.memory.geometries;
  perfStats.textures = renderer.info.memory.textures;
  perfStats.tier = tier.name;

  if (job && renderer.getContext().isContextLost()) job.abort();
  else job?.paint(canvas, t);
  tickCTA(t);
}
last = performance.now();
requestAnimationFrame(frame);

// Emotional dynamic Web Audio music box & harp score synchronized with the 29s narrative
function score(audioCtx, rawT, output = audioCtx.destination, horizon = 0.18) {
  const a = audioCtx,
    n = a.currentTime;
  const curT = rawT < 60 ? rawT : 28 + ((rawT - 28) % 32);
  let s = score._;
  if (
    !s ||
    s.a !== a ||
    curT < s.t - 0.03 ||
    Math.abs(curT - s.t - n + s.n) > 0.2
  ) {
    if (s) s.g.disconnect();
    const g = a.createGain();
    g.gain.value = 0.22;
    g.connect(output);
    s = score._ = { a, g, t: curT, n, end: curT - 0.001 };
  }
  s.t = curT;
  s.n = n;
  if (curT < 0 || curT >= 60) return;

  const dyn =
    curT < 3
      ? 0.56 + 0.18 * (curT / 3)
      : curT < 6
        ? 0.74 + 0.16 * ((curT - 3) / 3)
        : curT < 12.5
          ? 0.96
          : curT < 18
            ? 0.96 - 0.3 * ((curT - 12.5) / 5.5)
            : curT < 24
              ? 0.66 - 0.14 * ((curT - 18) / 6)
              : 0.5;
  s.g.gain.setTargetAtTime(0.22 * dyn, n, 0.25);

  const end = Math.min(60, curT + horizon);
  function note(p, x, d, v, w = "sine", r = 0.012) {
    if (x < s.end || x >= end || x < curT - 0.03) return;
    const o = a.createOscillator(),
      g = a.createGain(),
      b = n + Math.max(0, x - curT),
      e = b + Math.min(d, 60 - x + 0.35);
    o.type = w;
    o.frequency.value = 440 * 2 ** ((p - 69) / 12);
    g.gain.setValueAtTime(0.0001, b);
    g.gain.exponentialRampToValueAtTime(
      Math.max(0.0002, v),
      Math.min(b + r, e - 0.001),
    );
    g.gain.exponentialRampToValueAtTime(0.0001, e);
    o.connect(g);
    g.connect(s.g);
    o.start(b);
    o.stop(e + 0.01);
  }
  const chords = [
    0, 7, 9, 5, 2, 7, 0, 7, 9, 4, 5, 7, 0, 9, 5, 7, 0, 4, 9, 7, 5, 2, 7, 7, 0,
    5, 9, 2, 5, 7, 0, 5, 7, 0,
  ];
  const melody = [
    [4, 7, 12, 11, 7, 4],
    [2, 7, 11, 14, 11, 7],
    [0, 4, 9, 12, 11, 9],
    [5, 9, 12, 16, 12, 9],
    [2, 5, 9, 14, 12, 9],
    [7, 11, 14, 17, 14, 11],
    [12, 7, 4, 7, 12, 16],
    [11, 9, 7, 2, 5, 7],
  ];
  for (let i = 0; i < 34; i++) {
    const fast = i >= 6 && i < 14,
      warm = i >= 18,
      L = i < 6 ? 1.5 : fast ? 1.25 : warm ? 2.4 : 1.75,
      x =
        i < 6
          ? i * L
          : fast
            ? 9 + (i - 6) * L
            : warm
              ? 26 + (i - 18) * L
              : 19 + (i - 14) * L;
    if (x >= end || x + L < s.end) continue;
    const c = chords[i],
      q = [0, [2, 4, 9].includes(c) ? 3 : 4, 7],
      m = melody[[0, 7, 9, 5, 2, 4].indexOf(c)];
    note(36 + c, x, L * 0.9, warm ? 0.28 : 0.38, "triangle");
    for (const h of q) {
      note(48 + c + h, x, L * 1.45, warm ? 0.065 : 0.08, "triangle", 0.2);
      if (!warm) {
        for (let j = 1; j < 3; j++)
          note(60 + c + h, x + (j * L) / 3, L * 0.34, 0.068);
      }
    }
    for (let j = 0; j < 6; j++) {
      if ((!fast && j % 2 && j !== 5) || (warm && j % 3 !== 0)) continue;
      const p = 72 + (i === 33 ? 12 : m[i % 2 ? 5 - j : j]),
        b = x + (j * L) / 6;
      note(p, b, warm ? 2.6 : 1.15, warm ? 0.22 : 0.28);
      note(p + 12, b, 0.45, warm ? 0.055 : 0.08);
      note(p + 19, b, 0.22, 0.028);
    }
  }
  s.end = end;
}

if (!initial && new URLSearchParams(location.search).has("create")) {
  const gateDialog = document.querySelector("dialog[open]");
  const begin = () => {
    count("remake-start");
    card.edit(current);
  };
  if (gateDialog) gateDialog.addEventListener("close", begin, { once: true });
  else begin();
}

let filmPaused;
document.addEventListener("film-open", () => {
  filmPaused = paused;
  pause(true);
});
document.addEventListener("film-close", () => pause(filmPaused));
