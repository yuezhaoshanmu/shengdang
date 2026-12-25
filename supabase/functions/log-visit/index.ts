import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
};

function clip(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function getClientIp(req: Request): string {
  const cfIp = req.headers.get("cf-connecting-ip");
  if (cfIp) return clip(cfIp, 64);
  const xff = req.headers.get("x-forwarded-for");
  if (xff) return clip(xff.split(",")[0], 64);
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return clip(realIp, 64);
  return "unknown";
}

function parseDevice(ua: string) {
  const s = ua || "";
  const isTablet = /iPad|Tablet|PlayBook|Silk|(Android(?!.*Mobile))/i.test(s);
  const isMobile = !isTablet && /iPhone|iPod|Android.*Mobile|Windows Phone|Mobile|MicroMessenger/i.test(s);
  const device_type = isTablet ? "tablet" : isMobile ? "mobile" : "desktop";

  let os = "Other";
  if (/iPhone|iPad|iPod/i.test(s)) os = "iOS";
  else if (/HarmonyOS/i.test(s)) os = "HarmonyOS";
  else if (/Android/i.test(s)) os = "Android";
  else if (/Windows/i.test(s)) os = "Windows";
  else if (/Mac OS X|Macintosh/i.test(s)) os = "macOS";
  else if (/Linux/i.test(s)) os = "Linux";

  let browser = "Other";
  if (/MicroMessenger/i.test(s)) browser = "WeChat";
  else if (/QQ\//i.test(s)) browser = "QQ";
  else if (/Edg\//i.test(s)) browser = "Edge";
  else if (/Chrome\//i.test(s) && !/Edg\//i.test(s)) browser = "Chrome";
  else if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) browser = "Safari";
  else if (/Firefox\//i.test(s)) browser = "Firefox";

  return { device_type, os, browser };
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) {
    return new Response(JSON.stringify({ error: "Server misconfigured" }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    body = {};
  }

  const ua = clip(req.headers.get("user-agent") || "", 500);
  const { device_type, os, browser } = parseDevice(ua);
  const ip_address = getClientIp(req);

  const isWish = body.type === "wish";
  const table = isWish ? "wish_logs" : "visit_logs";
  const record = isWish
    ? {
        to_name: clip(body.to_name, 40),
        from_name: clip(body.from_name, 40),
        message: clip(body.message, 200),
        action: clip(body.action, 24) || "preview",
        ip_address,
        device_type,
        os,
        browser,
      }
    : {
        ip_address,
        device_type,
        os,
        browser,
        screen: clip(body.screen, 32),
        user_agent: ua,
        page_path: clip(body.page_path, 200) || "/",
        referrer: clip(body.referrer, 300),
      };

  const res = await fetch(`${supabaseUrl}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Prefer: "return=minimal",
    },
    body: JSON.stringify(record),
  });

  if (!res.ok) {
    return new Response(JSON.stringify({ ok: false }), {
      status: 502,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }

  return new Response(null, { status: 204, headers: CORS_HEADERS });
});
