import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { createHash } from "node:crypto";
import { route, fail, clientIp } from "@/lib/server/http";
import { env, isProd } from "@/lib/server/env";
import { enforce, LIMITS } from "@/lib/server/rateLimit";
import { randomToken } from "@/lib/server/crypto";
import { features, absoluteUrl } from "@/config/site";

/** Starts Google sign-in (OAuth 2.0 Authorization Code + PKCE + state). */
export const GET = route(
  async (req: NextRequest) => {
    const e = env();
    if (!features.googleLogin || !e.GOOGLE_CLIENT_ID || !e.GOOGLE_CLIENT_SECRET) {
      return fail(404, "Google sign-in is not enabled.");
    }
    await enforce(LIMITS.login, clientIp(req));
    const state = randomToken(24);
    const verifier = randomToken(48);
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const jar = await cookies();
    jar.set("th_oauth", JSON.stringify({ state, verifier }), {
      httpOnly: true,
      secure: isProd(),
      sameSite: "lax",
      path: "/api/user/auth/google",
      maxAge: 600,
    });
    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
      client_id: e.GOOGLE_CLIENT_ID,
      redirect_uri: absoluteUrl("/api/user/auth/google/callback"),
      response_type: "code",
      scope: "openid email profile",
      state,
      code_challenge: challenge,
      code_challenge_method: "S256",
      prompt: "select_account",
    }).toString();
    return NextResponse.redirect(url);
  },
  { skipOriginCheck: true },
);
