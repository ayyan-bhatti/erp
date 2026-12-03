// Signed session cookie. Runs on the server only (route handlers and proxy.ts), using Web Crypto
// so it works in every Next.js runtime. The browser never sees the secret or the password.

export const SESSION_COOKIE = "mizan_session";
export const SESSION_MAX_AGE = 60 * 60 * 12; // 12 hours

const enc = new TextEncoder();

function secret() {
  return process.env.MIZAN_SESSION_SECRET || "mizan-local-secret-change-me-in-production";
}

const b64url = (bytes: ArrayBuffer | Uint8Array) =>
  btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

async function hmac(message: string) {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret()), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

/** Compare two strings without leaking where they differ. */
export async function safeEqual(a: string, b: string) {
  const [x, y] = await Promise.all([hmac(`cmp:${a}`), hmac(`cmp:${b}`)]);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) diff |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return diff === 0;
}

export async function createSession(email: string) {
  const exp = Math.floor(Date.now() / 1000) + SESSION_MAX_AGE;
  const body = `${b64url(enc.encode(email))}.${exp}`;
  return `${body}.${await hmac(body)}`;
}

export async function readSession(token: string | undefined): Promise<{ email: string } | null> {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [user, exp, sig] = parts;
  if (!(await safeEqual(sig, await hmac(`${user}.${exp}`)))) return null;
  if (Number(exp) < Date.now() / 1000) return null;
  try {
    const email = new TextDecoder().decode(Uint8Array.from(atob(user.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));
    return { email };
  } catch {
    return null;
  }
}

/** The single login for this installation. Override with env vars when deploying for a client. */
export function adminCredentials() {
  return {
    email: (process.env.MIZAN_ADMIN_EMAIL || "admin@erp.test").toLowerCase(),
    password: process.env.MIZAN_ADMIN_PASSWORD || "admin123",
  };
}
