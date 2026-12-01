import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";

// Usage inside a route:
//   const { session, error } = await requireRole(["admin"]);
//   if (error) return error;
export async function requireRole(roles = ["admin"]) {
  const session = await auth();

  if (!session?.user) {
    return {
      error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }
  if (!roles.includes(session.user.role)) {
    return {
      error: NextResponse.json({ error: "Forbidden" }, { status: 403 }),
    };
  }
  return { session };
}
