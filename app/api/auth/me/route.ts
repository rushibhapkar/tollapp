import { NextRequest, NextResponse } from "next/server";
import { findUser } from "@/lib/users";

export async function GET(req: NextRequest) {
  const cookie = req.cookies.get("authUser");

  if (!cookie) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  let payload: { username: string; role: "admin" | "user" };
  try {
    payload = JSON.parse(decodeURIComponent(cookie.value));
  } catch {
    return NextResponse.json({ error: "Invalid session" }, { status: 401 });
  }

  if (payload.role === "admin") {
    return NextResponse.json({ username: payload.username, role: "admin", credits: null });
  }

  // Look up live credit balance rather than trusting a stale cookie value
const user = await findUser(payload.username);  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  return NextResponse.json({
    username: user.username,
    role: "user",
    credits: user.credits,
  });
}