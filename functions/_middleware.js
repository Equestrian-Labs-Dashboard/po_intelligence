import { authorize } from "./_lib/authz.js";
import { queueAccessLog } from "./_lib/audit.js";
import { canUseReport, hasBranch } from "./_lib/registry.js";

const REPORT_KEY = "po_intelligence";
const PROJECT_NAME = "P.O. Intelligence";

function enabled(value) {
  return ["1", "true", "yes", "on"].includes(String(value || "").trim().toLowerCase());
}
async function continueRequest(context, isDataPath) {
  const response = await context.next();
  if (!isDataPath) return response;
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "private, no-store, max-age=0");
  headers.set("CDN-Cache-Control", "no-store");
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}
function htmlEscape(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;","'":"&#039;"}[c]));
}
function accessDeniedResponse() {
  return new Response(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access denied</title></head><body style="font-family:Inter,Arial,sans-serif;text-align:center;padding:60px;background:#0b1c2b;color:#f4f8ff"><h1>Access denied</h1><p style="color:#7fa4c7">Your account is not authorized for P.O. Intelligence or this store.</p><p style="color:#7fa4c7">Ask the portal administrator to add P.O. Intelligence and Corro/Cavali access in the user registry.</p></body></html>`, {status:403, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store"}});
}
function setupErrorResponse(error) {
  const message = htmlEscape(error?.message || "Access configuration failed");
  return new Response(`<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><title>Access setup error</title></head><body style="font-family:Inter,Arial,sans-serif;text-align:center;padding:60px;background:#0b1c2b;color:#f4f8ff"><h1>Access setup error</h1><p style="color:#7fa4c7">P.O. Intelligence could not validate the user registry.</p><pre style="white-space:pre-wrap;text-align:left;max-width:860px;margin:24px auto;padding:16px;background:#10263b;border:1px solid #234768;border-radius:8px">${message}</pre></body></html>`, {status:500, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store"}});
}
function signInResponse(message = "Please sign in to view P.O. Intelligence.") {
  return new Response(`<!doctype html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>P.O. Intelligence Sign In</title><script src="https://accounts.google.com/gsi/client" async defer></script><style>body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:Inter,Arial,sans-serif;background:#0b1c2b;color:#f4f8ff}main{width:min(440px,calc(100vw - 32px));background:#10263b;border:1px solid #234768;border-radius:12px;padding:34px;box-shadow:0 18px 50px rgba(0,0,0,.25);text-align:center}h1{margin:0 0 10px;font-size:28px}p{margin:0 0 24px;color:#7fa4c7;line-height:1.5}#status{margin-top:16px;font-size:13px;color:#ff6678;min-height:18px}</style></head><body><main><h1>P.O. Intelligence</h1><p>${htmlEscape(message)}</p><div id="googleBtn"></div><div id="status"></div><p style="font-size:12px;margin-top:22px">Use the Google account authorized in the Equestrian Labs portal.</p></main><script>const statusEl=document.getElementById("status");function setStatus(t){statusEl.textContent=t||""}async function init(){try{const cfgRes=await fetch("/api/config",{cache:"no-store"});const cfg=await cfgRes.json();if(!cfgRes.ok||!cfg.googleClientId)throw new Error(cfg.error||"Google sign-in is not configured");google.accounts.id.initialize({client_id:cfg.googleClientId,callback:async({credential})=>{try{setStatus("Signing in...");const r=await fetch("/api/login",{method:"POST",credentials:"include",headers:{"content-type":"application/json"},body:JSON.stringify({credential})});const d=await r.json().catch(()=>({}));if(!r.ok)throw new Error(d.error||"Sign-in failed");location.reload()}catch(err){setStatus(err.message||"Sign-in failed")}}});google.accounts.id.renderButton(document.getElementById("googleBtn"),{theme:"outline",size:"large",width:300})}catch(err){setStatus(err.message||"Unable to initialize sign-in")}}window.onload=init</script></body></html>`, {status:401, headers:{"Content-Type":"text/html; charset=utf-8","Cache-Control":"private, no-store, max-age=0","CDN-Cache-Control":"no-store"}});
}

export async function onRequest(context) {
  const url = new URL(context.request.url);
  const isDataPath = url.pathname === "/data" || url.pathname.startsWith("/data/");
  const protectedPage = url.pathname === "/" || url.pathname === "/index.html" || url.pathname === "/index";
  const dataMatch = url.pathname.match(/^\/data\/(?:shopify\/(corro|cavali)-(?:sales\.json|inventory\.csv)|purchase-orders\/(corro|cavali)\.csv)$/i);
  const dataStore = (dataMatch?.[1] || dataMatch?.[2] || "").toLowerCase();

  // The public design preview can run without sign-in. Live files always fail closed.
  if (isDataPath && !enabled(context.env.AUTH_REQUIRED)) {
    return new Response("P.O. Intelligence data access is disabled until user authentication is configured.", {
      status: 503,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store" },
    });
  }
  if (!isDataPath && (!protectedPage || !enabled(context.env.AUTH_REQUIRED))) return context.next();
  if (isDataPath && !dataStore) {
    return new Response("Not found", { status: 404, headers: { "Cache-Control": "private, no-store, max-age=0", "CDN-Cache-Control": "no-store" } });
  }

  try {
    const { user } = await authorize(context);
    const allowedStores = ["corro", "cavali"].filter(store => hasBranch(user, store));
    if (!canUseReport(user, REPORT_KEY) || !allowedStores.length || (dataStore && !allowedStores.includes(dataStore))) {
      queueAccessLog(context, { project: PROJECT_NAME, reportKey: REPORT_KEY, action: "view", result: "denied", user });
      return accessDeniedResponse();
    }
    queueAccessLog(context, { project: PROJECT_NAME, reportKey: REPORT_KEY, action: "view", result: "allowed", user });
    return await continueRequest(context, isDataPath);
  } catch (e) {
    if (["session_missing", "session_expired", "session_invalid"].includes(e?.code)) {
      queueAccessLog(context, { project: PROJECT_NAME, reportKey: REPORT_KEY, action: "view", result: e.code });
      return signInResponse(e.code === "session_expired" ? "Your session expired. Please sign in again." : undefined);
    }
    if (!e?.status || Number(e.status) >= 500) {
      queueAccessLog(context, { project: PROJECT_NAME, reportKey: REPORT_KEY, action: "view", result: "setup_error" });
      return setupErrorResponse(e);
    }
    queueAccessLog(context, { project: PROJECT_NAME, reportKey: REPORT_KEY, action: "view", result: "denied" });
    return accessDeniedResponse();
  }
}
