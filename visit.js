// Silent background visitor & card-wish telemetry via Supabase Edge Function.
// Produces zero UI, zero prompts, never records photos, and never blocks rendering.

const DEFAULT_ENDPOINT =
  "https://veaebhjmiuxsywlemohv.supabase.co/functions/v1/log-visit";

function getEndpoint() {
  return (
    (typeof import.meta !== "undefined" &&
      import.meta.env?.VITE_VISIT_ENDPOINT) ||
    DEFAULT_ENDPOINT
  );
}

function postSilent(body) {
  try {
    if (location.protocol === "file:") return;
    if (navigator.webdriver) return;
    fetch(getEndpoint(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
      mode: "cors",
    }).catch(() => {});
  } catch {}
}

export function recordVisit() {
  try {
    if (location.protocol === "file:") return;
    if (navigator.webdriver) return;
    const key = "visit_logged_v1";
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}

    postSilent({
      type: "visit",
      screen: `${window.screen?.width || innerWidth}x${window.screen?.height || innerHeight}`,
      page_path: (location.pathname + location.search).slice(0, 200),
      referrer: (document.referrer || "").slice(0, 300),
    });
  } catch {}
}

let lastWishSig = "";

export function recordWish({ to = "", from = "", message = "", action = "preview" } = {}) {
  try {
    const to_name = String(to ?? "").trim().slice(0, 40);
    const from_name = String(from ?? "").trim().slice(0, 40);
    const msg = String(message ?? "").trim().slice(0, 200);
    const act = String(action ?? "preview").trim().slice(0, 24);
    const sig = `${act}|${to_name}|${from_name}|${msg}`;
    if (sig === lastWishSig) return;
    lastWishSig = sig;
    postSilent({
      type: "wish",
      to_name,
      from_name,
      message: msg,
      action: act,
    });
  } catch {}
}
