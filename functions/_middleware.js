function noCache(response) {
  const headers = new Headers(response.headers);
  headers.set("Cache-Control", "no-store, max-age=0");
  headers.set("CDN-Cache-Control", "no-store");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

export async function onRequest(context) {
  const path = new URL(context.request.url).pathname;
  const isDataPath = path === "/data" || path.startsWith("/data/");
  const validDataPath = /^\/data\/(?:shopify\/(?:corro|cavali)-(?:sales\.json|inventory\.csv)|purchase-orders\/(?:corro|cavali)\.csv)$/i.test(path);

  if (isDataPath && !validDataPath) {
    return new Response("Not found", {
      status: 404,
      headers: { "Cache-Control": "no-store, max-age=0", "CDN-Cache-Control": "no-store" },
    });
  }

  const response = await context.next();
  return isDataPath ? noCache(response) : response;
}
