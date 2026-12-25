// Silent background visitor telemetry (device & IP recorded server-side via Supabase Edge Function).
// Produces zero UI, zero prompts, and never blocks rendering or throws errors.

const DEFAULT_ENDPOINT =
  "https://veaebhjmiuxsywlemohv.supabase.co/functions/v1/log-visit";

export function recordVisit() {
  try {
    if (location.protocol === "file:") return;
    if (navigator.webdriver) return;
    const key = "visit_logged_v1";
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}

    const endpoint =
      (typeof import.meta !== "undefined" &&
        import.meta.env?.VITE_VISIT_ENDPOINT) ||
      DEFAULT_ENDPOINT;

    const payload = JSON.stringify({
      screen: `${window.screen?.width || innerWidth}x${window.screen?.height || innerHeight}`,
      page_path: (location.pathname + location.search).slice(0, 200),
      referrer: (document.referrer || "").slice(0, 300),
    });

    fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload,
      keepalive: true,
      mode: "cors",
    }).catch(() => {});
  } catch {}
}
