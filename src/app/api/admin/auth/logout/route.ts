import { route, ok } from "@/lib/server/http";
import { endSession } from "@/lib/server/auth";

export const POST = route(async () => {
  await endSession("admin");
  return ok({ message: "Signed out." });
});
