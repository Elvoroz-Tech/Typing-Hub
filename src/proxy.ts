import { NextResponse, type NextRequest } from "next/server";

/**
 * Edge gate for private PAGES (APIs do their own full auth checks).
 * Only checks that a session cookie exists — cheap, no DB — so signed-out
 * visitors are redirected to sign-in instead of seeing an empty page.
 */
const USER_PAGES = ["/user/profile", "/user/analytics", "/user/subscription"];
const ADMIN_PAGES = ["/admin/dashboard"];

const has = (req: NextRequest, names: string[]) => names.some((n) => req.cookies.has(n) || req.cookies.has(`__Host-${n}`));

export function proxy(req: NextRequest) {
  const p = req.nextUrl.pathname;
  if (USER_PAGES.some((x) => p.startsWith(x)) && !has(req, ["th_usr_at", "th_usr_rt"])) {
    const url = new URL("/user/auth/login", req.url);
    url.searchParams.set("next", p);
    return NextResponse.redirect(url);
  }
  if (ADMIN_PAGES.some((x) => p.startsWith(x)) && !has(req, ["th_adm_at", "th_adm_rt"])) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/user/:path*", "/admin/:path*"] };
