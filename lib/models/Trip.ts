// lib/models/Trip.ts
import { Schema, model, models } from "mongoose";

// Matches TollItem in lib/types/trip.ts
const TollItemSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true },
    highway: { type: String, required: true },
    state: { type: String, required: true },
    distance: { type: String, required: true },
    toll: { type: Number, default: null },
    timestamp: { type: String, default: null },
    timestampDate: { type: Date, default: null },
    closingBalance: { type: Number, default: null },
    transactionId: { type: String, required: true },
  },
  { _id: false }
);

// Matches RouteSummary in lib/types/trip.ts
const RouteSummarySchema = new Schema(
  {
    distance: { type: String, required: true },
    duration: { type: String, required: true },
    plazaCount: { type: Number, required: true },
    totalToll: { type: Number, required: true },
    routeName: { type: String, required: true },
    openingBalanceUsed: { type: Number, required: true },
    computedDuration: { type: String, required: true },
    estimatedArrival: { type: String, required: true },
  },
  { _id: false }
);

const TripSchema = new Schema(
  {
    truckNumber: { type: String, required: true },
    // Normalized (no spaces, uppercase) mirror of truckNumber, used for lookups.
    // Kept in sync in tripStorage.ts on every write — never set this directly elsewhere.
    truckNumberNormalized: { type: String, required: true, index: true },
    tripDate: { type: String, required: true }, // "YYYY-MM-DD", compares lexicographically
    generatedAt: { type: String, required: true }, // ISO timestamp

    // TripFormData has an index signature ([key: string]: unknown), so it's
    // inherently open-ended — Mixed is the correct type here, not a gap.
    formData: { type: Schema.Types.Mixed, required: true },

    summary: { type: RouteSummarySchema, required: true },
    tollItems: { type: [TollItemSchema], default: [] },
  },
  { timestamps: true }
);

// Every read query filters by truckNumberNormalized + tripDate range together.
TripSchema.index({ truckNumberNormalized: 1, tripDate: 1 });

export const Trip = models.Trip || model("Trip", TripSchema);