// lib/tripStorage.ts
//
// MongoDB-backed trip storage. Exported function signatures are unchanged
// from the flat-file version, so app/api/trips/* routes need no edits.
//
// The write-lock and JSON-file read/write from the old version are gone —
// Mongo handles concurrent writes at the document level, so there's nothing
// to serialize here.

import { connectDB } from "@/lib/db";
import { Trip } from "@/lib/models/Trip";
import type { TripRecord } from "./types/trip";

function normalizeTruckNumber(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export async function saveTrip(trip: TripRecord): Promise<TripRecord> {
  await connectDB();

  // Mongo owns _id now; the client-generated uuid (trip.id) is dropped rather
  // than stored. If anything downstream references trips by that uuid
  // (e.g. a URL or another collection), tell me and I'll keep it as a
  // separate indexed field instead of discarding it.
  const { id, ...rest } = trip;

  const doc = await Trip.create({
    ...rest,
    truckNumberNormalized: normalizeTruckNumber(trip.truckNumber),
  });

  return {
    id: doc._id.toString(),
    truckNumber: doc.truckNumber,
    tripDate: doc.tripDate,
    generatedAt: doc.generatedAt,
    formData: doc.formData,
    summary: doc.summary,
    tollItems: doc.tollItems,
  } as TripRecord;
}

export async function getTripsInRange(
  truckNumber: string,
  from: string,
  to: string
): Promise<TripRecord[]> {
  await connectDB();

  const targetTruck = normalizeTruckNumber(truckNumber);

  const trips = await Trip.find({
    truckNumberNormalized: targetTruck,
    tripDate: { $gte: from, $lte: to },
  })
    .sort({ tripDate: 1 })
    .lean();

  return trips.map((t: any) => ({
    id: t._id.toString(),
    truckNumber: t.truckNumber,
    tripDate: t.tripDate,
    generatedAt: t.generatedAt,
    formData: t.formData,
    summary: t.summary,
    tollItems: t.tollItems,
  }));
}