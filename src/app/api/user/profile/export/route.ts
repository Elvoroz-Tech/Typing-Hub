import { NextResponse } from "next/server";
import { route } from "@/lib/server/http";
import { connectDB } from "@/lib/server/db";
import { requireUser } from "@/lib/server/auth";
import { enforce } from "@/lib/server/rateLimit";
import { TestResult } from "@/models/TestResult";
import { publicUser } from "@/models/User";
import { siteConfig } from "@/config/site";

/** Download all of my data as JSON (data-portability). */
export const GET = route(async () => {
  const me = await requireUser();
  await enforce({ name: "export", limit: 5, windowSec: 3600 }, String(me._id));
  await connectDB();
  const results = await TestResult().find({ user: me._id }).sort({ createdAt: -1 }).limit(5000).lean();
  const body = JSON.stringify({ exportedAt: new Date().toISOString(), site: siteConfig.name, profile: publicUser(me), results }, null, 2);
  return new NextResponse(body, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="${siteConfig.name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-my-data.json"`,
    },
  });
});
