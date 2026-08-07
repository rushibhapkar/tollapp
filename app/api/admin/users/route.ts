import { NextRequest, NextResponse } from "next/server";
import { getUsers, createUser } from "@/lib/users";

// NOTE: in a production system, both handlers below should also verify the
// request's session cookie has role "admin" before proceeding — this route
// is currently only "protected" by middleware.ts blocking page navigation to
// /admin, not by checking the API call itself.

export async function GET() {
  const users = await getUsers(); // password included on purpose — admin panel displays it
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

    const user = await createUser(username, password, Number(initialCredits) || 0);
    return NextResponse.json({ user });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user" },
      { status: 400 }
    );
  }
}