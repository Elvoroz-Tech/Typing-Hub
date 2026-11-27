import "server-only";
import type { NextRequest } from "next/server";
import { AuditLog, type AuditLogDoc } from "@/models/AuditLog";
import { clientIp } from "./http";
import { Types } from "mongoose";

/** Fire-and-forget security audit record. Never throws. */
export async function audit(
  req: NextRequest | Request | null,
  action: string,
  actor: { id?: string | Types.ObjectId | null; kind: AuditLogDoc["actorKind"] },
  meta?: Record<string, unknown>,
) {
  try {
    await AuditLog().create({
      actorId: actor.id ? new Types.ObjectId(String(actor.id)) : null,
      actorKind: actor.kind,
      action,
      ip: req ? clientIp(req) : undefined,
      userAgent: req?.headers.get("user-agent")?.slice(0, 300) || undefined,
      meta,
    });
  } catch (e) {
    console.error("[audit] failed", action, e);
  }
}
