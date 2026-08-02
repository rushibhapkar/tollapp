//app\api\toll\route.ts
import { NextRequest, NextResponse } from "next/server";
import { mockTollResponse } from "./mockData";

const TOLLGURU_ENDPOINT =
  "https://apis.tollguru.com/toll/v2/origin-destination-waypoints";

// Map your form's vehicle labels to TollGuru's vehicleType enum
const VEHICLE_TYPE_MAP: Record<string, string> = {
  "Car / Jeep / Van": "2AxlesAuto",
  "LCV / Mini Bus": "2AxlesTruck",
  "Bus (2 Axle)": "2AxlesBus",
  "Bus (3 Axle)": "3AxlesBus",
  "Truck (2 Axle)": "2AxlesTruck",
  "3 Axle Commercial": "3AxlesTruck",
  "Truck (4 Axle)": "4AxlesTruck",
  "Truck (5 Axle)": "5AxlesTruck",
  "Truck (6 Axle)": "6AxlesTruck",
  "Truck (7 Axle / MAV)": "7AxlesTruck",
};

export async function POST(req: NextRequest) {
  // MOCK MODE: set MOCK_TOLL_DATA=true in .env.local to skip TollGuru entirely
  // and return saved sample data instead. Use this while testing UI/PDF changes
  // so you don't burn through the free-tier daily request limit.
  if (process.env.MOCK_TOLL_DATA === "true") {
    // Simulate a bit of network delay so loading states still feel real
    await new Promise((resolve) => setTimeout(resolve, 600));
    return NextResponse.json(mockTollResponse);
  }

  const apiKey = process.env.TOLLGURU_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Server is missing TOLLGURU_API_KEY" },
      { status: 500 }
    );
  }

  try {
const body = await req.json();
    const { from, to, vehicleType, tripDate, startTime } = body as {
      from: string;
      to: string;
      vehicleType: string;
      tripDate?: string;  // "YYYY-MM-DD"
      startTime?: string; // "HH:MM" (24hr), optional
    };

    if (!from || !to) {
      return NextResponse.json(
        { error: "'from' and 'to' are required" },
        { status: 400 }
      );
    }

    // Build departure_time from the user's chosen date + time.
    // Falls back to "now" if no date was provided, and to "09:00" if
    // a date was given but no start time.
    let departureTimestamp = Math.floor(Date.now() / 1000);
    if (tripDate) {
      const timePart = startTime && startTime.length > 0 ? startTime : "09:00";
      const localDateTime = new Date(`${tripDate}T${timePart}:00+05:30`); // IST
      if (!isNaN(localDateTime.getTime())) {
        departureTimestamp = Math.floor(localDateTime.getTime() / 1000);
      }
    }

    const tollGuruBody = {
      from: { address: from },
      to: { address: to },
      vehicle: { type: VEHICLE_TYPE_MAP[vehicleType] ?? "2AxlesAuto" },
      departure_time: departureTimestamp,
      currency: "INR",
      country: "IND",
    };

    const response = await fetch(TOLLGURU_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(tollGuruBody),
    });

    const data = await response.json();

    if (!response.ok) {
      return NextResponse.json(
        { error: data?.message ?? "TollGuru request failed" },
        { status: response.status }
      );
    }

    return NextResponse.json(data);
  } catch (err) {
    console.error("Toll API error:", err);
    return NextResponse.json(
      { error: "Unexpected server error" },
      { status: 500 }
    );
  }
}