import { route, ok } from "@/lib/server/http";
import { endSession } from "@/lib/server/auth";

export const POST = route(async () => {
  await endSession("user");
  return ok({ message: "Signed out." });
});
