// app/api/trips/range/route.ts

import { NextRequest, NextResponse } from "next/server";
import { getTripsInRange } from "@/lib/tripStorage";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const truckNumber = searchParams.get("truckNumber");
  const from = searchParams.get("from");
  const to = searchParams.get("to");

  if (!truckNumber || !from || !to) {
    return NextResponse.json(
      { error: "truckNumber, from and to are required query params" },
      { status: 400 }
    );
  }

  // Basic sanity check on date format to avoid silent bad-range bugs
  const dateRe = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRe.test(from) || !dateRe.test(to)) {
    return NextResponse.json(
      { error: "from/to must be in YYYY-MM-DD format" },
      { status: 400 }
    );
  }
  if (from > to) {
    return NextResponse.json(
      { error: "'from' date must not be after 'to' date" },
      { status: 400 }
    );
  }

  try {
    const trips = await getTripsInRange(truckNumber, from, to);
    return NextResponse.json({ trips });
  } catch (err) {
    console.error("Get trips range error:", err);
    return NextResponse.json(
      { error: "Could not fetch trip data" },
      { status: 500 }
    );
  }
}