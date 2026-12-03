import { NextResponse, type NextRequest } from "next/server";
import { readSession, SESSION_COOKIE } from "@/lib/session";

// Every page sits behind the login. Only the sign-in page and the sign-in API are public.
export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const session = await readSession(request.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = pathname === "/login";

  if (pathname.startsWith("/api/auth/")) return NextResponse.next();

  if (!session) {
    if (isLogin) return NextResponse.next();
    if (pathname.startsWith("/api/")) return NextResponse.json({ ok: false }, { status: 401 });
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (isLogin || pathname === "/") return NextResponse.redirect(new URL("/dashboard", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|icon|.*\\.(?:png|jpg|svg|ico|webp|woff2?)$).*)"],
};
