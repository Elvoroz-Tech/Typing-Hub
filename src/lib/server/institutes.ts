import "server-only";
import { randomBytes } from "node:crypto";
import { features } from "@/config/site";
import { HttpError } from "./http";

/** Institute mode is OFF unless NEXT_PUBLIC_ENABLE_INSTITUTES=true (VPS only). */
export function requireInstitutes() {
  if (!features.institutes) throw new HttpError(404, "Not found.");
}

const A = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";
export const joinCode = () => [...randomBytes(6)].map((b) => A[b % A.length]).join("");
