import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { route } from "@/lib/server/http";
import { env } from "@/lib/server/env";
import { connectDB } from "@/lib/server/db";
import { safeEqual, randomToken } from "@/lib/server/crypto";
import { hashPassword, startSession } from "@/lib/server/auth";
import { audit } from "@/lib/server/audit";
import { features, absoluteUrl } from "@/config/site";
import { User } from "@/models/User";

const back = (reason: string) => NextResponse.redirect(absoluteUrl(`/user/auth/login?error=${encodeURIComponent(reason)}`));

export const GET = route(
  async (req: NextRequest) => {
    const e = env();
    if (!features.googleLogin || !e.GOOGLE_CLIENT_ID || !e.GOOGLE_CLIENT_SECRET) return back("google_disabled");
    const jar = await cookies();
    const raw = jar.get("th_oauth")?.value;
    jar.set("th_oauth", "", { path: "/api/user/auth/google", maxAge: 0 });
    const code = req.nextUrl.searchParams.get("code");
    const state = req.nextUrl.searchParams.get("state");
    if (!raw || !code || !state) return back("google_failed");
    let saved: { state: string; verifier: string };
    try {
      saved = JSON.parse(raw);
    } catch {
      return back("google_failed");
    }
    if (!safeEqual(saved.state, state)) return back("google_state");

    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: e.GOOGLE_CLIENT_ID,
        client_secret: e.GOOGLE_CLIENT_SECRET,
        redirect_uri: absoluteUrl("/api/user/auth/google/callback"),
        grant_type: "authorization_code",
        code_verifier: saved.verifier,
      }),
    });
    if (!tokenRes.ok) return back("google_failed");
    const tokens = (await tokenRes.json()) as { access_token?: string };
    if (!tokens.access_token) return back("google_failed");

    const infoRes = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (!infoRes.ok) return back("google_failed");
    const info = (await infoRes.json()) as { sub: string; email?: string; email_verified?: boolean; name?: string; picture?: string };
    if (!info.email || !info.email_verified) return back("google_unverified");

    await connectDB();
    const email = info.email.toLowerCase();
    let user = await User().findOne({ email });
    if (user?.isDeleted) return back("account_deleted");
    if (!user) {
      user = await User().create({
        name: (info.name || email.split("@")[0]).slice(0, 100),
        email,
        password: await hashPassword(randomToken(32) + "Aa1"),
        emailVerified: true,
        avatar: info.picture ? { data: info.picture } : undefined,
        socialLogins: { google: { id: info.sub } },
        badges: [{ name: "Newbie", earnedAt: new Date(), description: "Joined the platform" }],
      });
      await audit(req, "user.signup_google", { id: user._id, kind: "user" });
    } else {
      if (!user.isActive || user.isBlocked) return back("account_disabled");
      user.emailVerified = true;
      user.socialLogins = { ...(user.socialLogins || {}), google: { id: info.sub } };
    }
    user.lastLogin = new Date();
    await user.save();
    await startSession("user", user._id, req);
    await audit(req, "user.login_google", { id: user._id, kind: "user" });
    return NextResponse.redirect(absoluteUrl("/"));
  },
  { skipOriginCheck: true },
);
