// lib/tripStorage.ts

import { promises as fs } from "fs";
import path from "path";
import type { TripDataFile, TripRecord } from "./types/trip";

const DATA_DIR = path.join(process.cwd(), "data");
const DATA_FILE = path.join(DATA_DIR, "tripData.json");

// Flat-file writes aren't atomic — two requests writing at once can corrupt
// the JSON. This in-memory queue serializes all read-modify-write cycles
// within a single Node process. It does NOT protect against multiple
// server instances/processes (e.g. serverless, PM2 cluster mode). Fine for
// a single long-running Node server; revisit if you scale beyond that.
let writeQueue: Promise<unknown> = Promise.resolve();

function withLock<T>(fn: () => Promise<T>): Promise<T> {
  const result = writeQueue.then(fn, fn);
  // Swallow errors in the queue chain itself so one failed write doesn't
  // permanently jam subsequent writes.
  writeQueue = result.catch(() => undefined);
  return result;
}

async function ensureDataFile(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(DATA_FILE);
  } catch {
    const empty: TripDataFile = { trips: [] };
    await fs.writeFile(DATA_FILE, JSON.stringify(empty, null, 2), "utf-8");
  }
}

async function readTrips(): Promise<TripDataFile> {
  await ensureDataFile();
  const raw = await fs.readFile(DATA_FILE, "utf-8");
  try {
    const parsed = JSON.parse(raw) as TripDataFile;
    if (!Array.isArray(parsed.trips)) return { trips: [] };
    return parsed;
  } catch {
    // Corrupted file — fail safe rather than crashing every request.
    console.error("tripData.json is corrupted; resetting to empty.");
    return { trips: [] };
  }
}

async function writeTrips(data: TripDataFile): Promise<void> {
  await fs.writeFile(DATA_FILE, JSON.stringify(data, null, 2), "utf-8");
}

export async function saveTrip(trip: TripRecord): Promise<TripRecord> {
  return withLock(async () => {
    const data = await readTrips();
    data.trips.push(trip);
    await writeTrips(data);
    return trip;
  });
}

function normalizeTruckNumber(value: string): string {
  return value.replace(/\s+/g, "").toUpperCase();
}

export async function getTripsInRange(
  truckNumber: string,
  from: string,
  to: string
): Promise<TripRecord[]> {
  const data = await readTrips();
  const targetTruck = normalizeTruckNumber(truckNumber);

  return data.trips
    .filter((trip) => {
      const sameTruck = normalizeTruckNumber(trip.truckNumber) === targetTruck;
      const inRange = trip.tripDate >= from && trip.tripDate <= to; // "YYYY-MM-DD" strings compare correctly lexicographically
      return sameTruck && inRange;
    })
    .sort((a, b) => a.tripDate.localeCompare(b.tripDate));
}