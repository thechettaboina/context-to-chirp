// Posts to X with the owner's OAuth 1.0a user keys (needs write access).
function enc(s: string) {
  return encodeURIComponent(s).replace(/[!'()*]/g, (c) => "%" + c.charCodeAt(0).toString(16).toUpperCase());
}

async function hmacSha1(key: string, data: string) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-1" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, new TextEncoder().encode(data));
  return btoa(String.fromCharCode(...new Uint8Array(sig)));
}

export type PostResult = { ok: true; id: string } | { ok: false; status: number; error: string };

export function xKeysConfigured() {
  return ["X_CONSUMER_KEY", "X_CONSUMER_SECRET", "X_ACCESS_TOKEN", "X_ACCESS_TOKEN_SECRET"].every((n) => !!process.env[n]);
}

export async function postToX(text: string): Promise<PostResult> {
  const ck = process.env["X_CONSUMER_KEY"];
  const cs = process.env["X_CONSUMER_SECRET"];
  const at = process.env["X_ACCESS_TOKEN"];
  const as = process.env["X_ACCESS_TOKEN_SECRET"];
  if (!ck || !cs || !at || !as) return { ok: false, status: 0, error: "X keys are not set up yet" };
  const url = "https://api.x.com/2/tweets";
  const oauth: Record<string, string> = {
    oauth_consumer_key: ck,
    oauth_nonce: crypto.randomUUID().replace(/-/g, ""),
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: Math.floor(Date.now() / 1000).toString(),
    oauth_token: at,
    oauth_version: "1.0",
  };
  const paramStr = Object.keys(oauth).sort().map((k) => `${enc(k)}=${enc(oauth[k]!)}`).join("&");
  const base = `POST&${enc(url)}&${enc(paramStr)}`;
  oauth["oauth_signature"] = await hmacSha1(`${enc(cs)}&${enc(as)}`, base);
  const header = "OAuth " + Object.keys(oauth).sort().map((k) => `${enc(k)}="${enc(oauth[k]!)}"`).join(", ");
  const res = await fetch(url, {
    method: "POST",
    headers: { Authorization: header, "Content-Type": "application/json" },
    body: JSON.stringify({ text }),
  });
  const body = await res.text();
  if (!res.ok) {
    console.error(`X post failed [${res.status}]: ${body}`);
    return { ok: false, status: res.status, error: `X said ${res.status}: ${body.slice(0, 300)}` };
  }
  try {
    const json = JSON.parse(body) as { data?: { id?: string } };
    return { ok: true, id: json.data?.id ?? "" };
  } catch {
    return { ok: true, id: "" };
  }
}
