import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/server/db";

/** Liveness/readiness probe for Docker / uptime monitors. Reveals no internals. */
export async function GET() {
  let db = false;
  try {
    await connectDB();
    db = mongoose.connection.readyState === 1;
  } catch {
    db = false;
  }
  return NextResponse.json({ ok: db, db: db ? "up" : "down", time: new Date().toISOString() }, { status: db ? 200 : 503 });
}
