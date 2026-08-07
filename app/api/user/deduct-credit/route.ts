import { NextRequest, NextResponse } from "next/server";
import { deductCredit } from "@/lib/users";
import { CREDIT_COST_PER_DOWNLOAD } from "@/lib/auth";

export async function POST(req: NextRequest) {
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

  // Admin account isn't charged for downloads
  if (payload.role === "admin") {
    return NextResponse.json({ success: true, role: "admin", credits: null });
  }

  const result = await deductCredit(payload.username, CREDIT_COST_PER_DOWNLOAD);
  if (!result.success) {
    return NextResponse.json({ error: result.error ?? "Failed to deduct credit" }, { status: 400 });
  }

  return NextResponse.json({ success: true, credits: result.user!.credits });
}