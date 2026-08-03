// app/api/trips/save/route.ts

import { NextRequest, NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { saveTrip } from "@/lib/tripStorage";
import type { TripRecord, TripFormData, RouteSummary, TollItem } from "@/lib/types/trip";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { formData, summary, tollItems } = body as {
      formData: TripFormData;
      summary: RouteSummary;
      tollItems: TollItem[];
    };

    if (!formData?.truckNumber || !formData?.tripDate) {
      return NextResponse.json(
        { error: "formData.truckNumber and formData.tripDate are required" },
        { status: 400 }
      );
    }
    if (!summary || !Array.isArray(tollItems)) {
      return NextResponse.json(
        { error: "summary and tollItems are required" },
        { status: 400 }
      );
    }

    const trip: TripRecord = {
      id: randomUUID(),
      truckNumber: formData.truckNumber,
      tripDate: formData.tripDate,
      generatedAt: new Date().toISOString(),
      formData,
      summary,
      tollItems,
    };

    const saved = await saveTrip(trip);
    return NextResponse.json({ trip: saved }, { status: 201 });
  } catch (err) {
    console.error("Save trip error:", err);
    return NextResponse.json(
      { error: "Could not save trip data" },
      { status: 500 }
    );
  }
}