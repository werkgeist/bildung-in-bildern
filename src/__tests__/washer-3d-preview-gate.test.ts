import { expect, it } from "vitest";
import { onRequest } from "../../scripts/waschmaschine-3d/functions/_middleware";

const base = "https://example.test";
const route = "/ausprobieren/waschmaschine-3d/";
const asset = "/waschmaschine-3d-assets/washer.glb";

function request(path: string, token: string | undefined, cookie = "") {
  return onRequest({
    request: new Request(base + path, { headers: { Cookie: cookie } }),
    env: { ACCESS_TOKEN: token },
    next: async () => new Response("protected content"),
  });
}

it.each([route, asset, "/_next/static/chunks/preview.js", "/api/", "/dashboard", "/admin"])(
  "denies anonymous access to %s without exceptions", async (path) => {
    expect((await request(path, "QA-only")).status).toBe(403);
  },
);

it("fails closed when the preview binding is missing", async () => {
  expect((await request(route, undefined)).status).toBe(503);
});

it("exchanges an invitation for a secure host-only cookie and a token-free redirect", async () => {
  const response = await request(`${route}?token=QA-only&dryrun=true`, "QA-only");
  expect(response.status).toBe(302);
  expect(response.headers.get("Location")).toBe(`${route}?dryrun=true`);
  expect(response.headers.get("Set-Cookie")).toMatch(/^bib-access-token=QA-only;Path=\/;HttpOnly;Secure;SameSite=Lax;/);
  expect(response.headers.get("Set-Cookie")).not.toContain("Domain=");
  expect(response.headers.get("Referrer-Policy")).toBe("no-referrer");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});

it("permits authenticated assets but prevents a shared cache from serving them to anonymous users", async () => {
  const response = await request(asset, "QA-only", "bib-access-token=QA-only");
  expect(await response.text()).toBe("protected content");
  expect(response.headers.get("Cache-Control")).toContain("no-store");
});

it("rejects malformed cookies and does not accept an incorrect invitation", async () => {
  expect((await request(route, "QA-only", "bib-access-token=%FF")).status).toBe(403);
  expect((await request(`${route}?token=wrong`, "QA-only")).status).toBe(403);
});
