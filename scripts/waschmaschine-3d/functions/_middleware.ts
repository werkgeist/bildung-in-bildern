const INVITATION_PATH = "/ausprobieren/waschmaschine-3d/";
const COOKIE = "bib-access-token";
const NO_LEAK = {
  "Cache-Control": "private, no-store",
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow",
};

function denial(status: 403 | 503): Response {
  return new Response(`<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Geschützte Vorschau</title><main><h1>Geschützte Vorschau</h1><p>${status === 503 ? "Die Vorschau ist gerade nicht verfügbar." : "Öffne die Seite über deinen privaten Einladungslink."}</p></main></html>`, {
    status,
    headers: { ...NO_LEAK, "Content-Type": "text/html;charset=UTF-8" },
  });
}

export async function onRequest({ request, env, next }: {
  request: Request;
  env: { ACCESS_TOKEN?: string };
  next: () => Promise<Response>;
}): Promise<Response> {
  const expected = env.ACCESS_TOKEN;
  if (!expected) return denial(503);

  const url = new URL(request.url);
  if (url.searchParams.has("token")) {
    if (url.pathname !== INVITATION_PATH || url.searchParams.get("token") !== expected) return denial(403);
    url.searchParams.delete("token");
    return new Response(null, {
      status: 302,
      headers: {
        ...NO_LEAK,
        Location: INVITATION_PATH + url.search,
        "Set-Cookie": `${COOKIE}=${encodeURIComponent(expected)};Path=/;HttpOnly;Secure;SameSite=Lax;Max-Age=2592000`,
      },
    });
  }

  // Compare the encoded form we set; malformed cookie escapes simply do not match.
  const cookie = request.headers.get("Cookie")?.split(";").map((item) => item.trim()) ?? [];
  if (!cookie.includes(`${COOKIE}=${encodeURIComponent(expected)}`)) return denial(403);
  const upstream = await next();
  const response = new Response(upstream.body, upstream);
  for (const [key, value] of Object.entries(NO_LEAK)) response.headers.set(key, value);
  return response;
}
