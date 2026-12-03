import { NextResponse } from "next/server";
import { adminCredentials, createSession, safeEqual, SESSION_COOKIE, SESSION_MAX_AGE } from "@/lib/session";

export async function POST(request: Request) {
  let body: { email?: unknown; password?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const email = String(body.email ?? "").trim().toLowerCase();
  const password = String(body.password ?? "");
  const admin = adminCredentials();

  const ok = (await safeEqual(email, admin.email)) && (await safeEqual(password, admin.password));
  if (!ok) {
    // Slow down guessing.
    await new Promise((r) => setTimeout(r, 600));
    return NextResponse.json({ ok: false, error: "That email and password don't match." }, { status: 401 });
  }

  const res = NextResponse.json({ ok: true, email: admin.email });
  res.cookies.set(SESSION_COOKIE, await createSession(admin.email), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && !request.url.startsWith("http://localhost"),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
