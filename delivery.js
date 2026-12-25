import { mini } from "./mini.js";
import { validate } from "./validate.js";
import { DEFAULT_GREETING, normalizeGreeting } from "./config.js";

export const fallback = DEFAULT_GREETING;
export const offline = document.querySelector("meta[name=gift]");

async function pack(data, full) {
  const photos = [];
  for (const blob of data.photos) {
    try {
      photos.push(
        await mini(
          blob,
          full
            ? 63000
            : Math.min(48000, Math.floor(180000 / data.photos.length)),
        ),
      );
    } catch {
      throw Error("照片无法处理，请换用较小的 JPEG 或 PNG 文件。");
    }
  }
  return encodeCard(data, photos);
}

function encodeCard(data, photos) {
  const msg = data.message?.trim() ? data.message.trim() : fallback;
  const card = validate({ ...data, message: msg, photos });
  const bytes = new TextEncoder().encode(JSON.stringify(card));
  let bin = "";
  for (let i = 0; i < bytes.length; i += 16384)
    bin += String.fromCharCode(...bytes.subarray(i, i + 16384));
  return btoa(bin).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

export function readCard(hash = location.hash) {
  const token =
    offline?.content ?? new URLSearchParams(hash.slice(1)).get("gift");
  if (!token) return null;
  try {
    if (token.length > 1450000 || !/^[\w-]+$/.test(token)) throw Error();
    const raw = Uint8Array.from(
      atob(token.replaceAll("-", "+").replaceAll("_", "/")),
      (c) => c.charCodeAt(0),
    );
    const parsed = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(raw),
    );
    if (!parsed.message || !String(parsed.message).trim()) {
      parsed.message = fallback;
    }
    const data = validate(parsed);
    data.photos = data.photos.map(
      (s) =>
        new Blob([Uint8Array.from(atob(s), (c) => c.charCodeAt(0))], {
          type: "image/jpeg",
        }),
    );
    return data;
  } catch {
    const msg = document.createElement("p");
    msg.style.cssText =
      "position:fixed;top:14%;width:100%;text-align:center;z-index:3";
    msg.textContent = "贺卡内容不完整，请重新打开完整链接。";
    document.body.append(msg);
    setTimeout(() => msg.remove(), 6000);
    return null;
  }
}

export function makeLink(data) {
  return data.photos.length
    ? pack(data, false).then(cardUrl)
    : cardUrl(encodeCard(data, []));
}

function cardUrl(payload) {
  const url = new URL(location.href);
  url.search = "";
  url.hash = "gift=" + payload;
  return url.href;
}

export async function onDownload(data) {
  const payload = await pack(data, true);
  const response = await fetch(new URL("postcard-template.txt", location.href));
  const html = await response.text();
  if (!response.ok || !html.includes('content="__GIFT_PAYLOAD__"'))
    throw Error("未能加载离线模板，请刷新后重试。");
  const file = new Blob(
    [html.replace('content="__GIFT_PAYLOAD__"', 'content="' + payload + '"')],
    { type: "text/html;charset=utf-8" },
  );
  const a = document.createElement("a");
  a.download = "圣诞快乐.html";
  a.href = URL.createObjectURL(file);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}

// Safe localStorage default-greeting migration: preserves custom text, updates legacy default if stored.
export function migrateStoredGreeting() {
  try {
    for (const key of ["stardust.greeting", "tree.greeting", "noel.greeting"]) {
      const val = localStorage.getItem(key);
      if (val !== null) {
        const migrated = normalizeGreeting(val);
        if (migrated !== val) localStorage.setItem(key, migrated);
      }
    }
  } catch {}
}
