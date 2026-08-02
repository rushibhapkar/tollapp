import { NextRequest, NextResponse } from "next/server";
import { getUsers, createUser } from "@/lib/users";

// NOTE: in a production system, both handlers below should also verify the
// request's session cookie has role "admin" before proceeding — this route
// is currently only "protected" by middleware.ts blocking page navigation to
// /admin, not by checking the API call itself. Add that check before this
// goes anywhere near real users.

export async function GET() {
  const users = getUsers().map(({ password, ...safeUser }) => safeUser);
  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  try {
    const { username, password, initialCredits } = await req.json();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Username and password are required" },
        { status: 400 }
      );
    }

    const user = createUser(username, password, Number(initialCredits) || 0);
    const { password: _pw, ...safeUser } = user;
    return NextResponse.json({ user: safeUser });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user" },
      { status: 400 }
    );
  }
}