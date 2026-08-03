// lib/types/trip.ts

export interface TollItem {
  id: string;
  name: string;
  highway: string;
  state: string;
  distance: string;
  toll: number | null;
  timestamp: string | null;
  closingBalance: number | null;
  transactionId: string;
}

export interface RouteSummary {
  distance: string;
  duration: string;
  plazaCount: number;
  totalToll: number;
  routeName: string;
  openingBalanceUsed: number;
  computedDuration: string;
  estimatedArrival: string;
}

export interface TripFormData {
  from: string;
  to: string;
  truckNumber: string;
  vehicleType: string;
  tripDate: string; // "YYYY-MM-DD" — used for range filtering
  startTime?: string;
  [key: string]: unknown; // tolerate extra fields without breaking storage
}

export interface TripRecord {
  id: string;
  truckNumber: string;
  tripDate: string; // "YYYY-MM-DD"
  generatedAt: string; // ISO timestamp of when the PDF was created
  formData: TripFormData;
  summary: RouteSummary;
  tollItems: TollItem[];
}

export interface TripDataFile {
  trips: TripRecord[];
}