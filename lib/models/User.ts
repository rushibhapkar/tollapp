// lib/models/User.ts
import { Schema, model, models } from "mongoose";

// Password stored in plain text at your request, so admin can view it
// directly. No hashing applied.
const UserSchema = new Schema(
  {
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    credits: { type: Number, required: true, default: 0 },
    role: { type: String, enum: ["admin", "user"], default: "user" },
  },
  { timestamps: { createdAt: "createdAt", updatedAt: false } }
);

UserSchema.index({ username: 1 }, { collation: { locale: "en", strength: 2 } });

export const User = models.User || model("User", UserSchema);