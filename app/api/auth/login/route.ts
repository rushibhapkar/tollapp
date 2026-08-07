import { NextRequest, NextResponse } from "next/server";
import { validateUser } from "@/lib/users";

const AUTH_COOKIE_NAME = "authUser";
const AUTH_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 8; // 8 hours

function setSessionCookie(
  res: NextResponse,
  payload: { username: string; role: "admin" | "user" }
) {
  res.cookies.set(AUTH_COOKIE_NAME, encodeURIComponent(JSON.stringify(payload)), {
    httpOnly: true,
    path: "/",
    maxAge: AUTH_COOKIE_MAX_AGE_SECONDS,
    sameSite: "lax",
  });
}

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }

    // Single lookup covers both admin and regular users now — role comes
    // from the DB document, not a hardcoded constant.
    const user = await validateUser(username, password);
    if (!user) {
      return NextResponse.json(
        { error: "Invalid username or password" },
        { status: 401 }
      );
    }

    const res = NextResponse.json({
      success: true,
      role: user.role,
      username: user.username,
      credits: user.role === "admin" ? null : user.credits,
    });
    setSessionCookie(res, { username: user.username, role: user.role });
    return res;
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Unexpected server error" }, { status: 500 });
  }
}