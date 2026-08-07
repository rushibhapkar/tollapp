import { NextRequest, NextResponse } from "next/server";
import { addCredit } from "@/lib/users";

export async function POST(req: NextRequest) {
  const { username, amount } = await req.json();

  if (!username || !amount) {
    return NextResponse.json(
      { error: "username and amount are required" },
      { status: 400 }
    );
  }

  const user = await addCredit(username, Number(amount));
  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const { password, ...safeUser } = user;
  return NextResponse.json({ user: safeUser });
}