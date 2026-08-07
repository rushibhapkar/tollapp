// lib/users.ts
//
// MongoDB-backed user store. Passwords are stored and compared as PLAIN
// TEXT — no hashing — so admin can view them directly. Every function here
// is ASYNC (Mongo access).

import { connectDB } from "@/lib/db";
import { User as UserModel } from "@/lib/models/User";

export interface User {
  id: string;
  username: string;
  password: string; // plain text
  credits: number;
  role: "admin" | "user";
  createdAt: string;
}

function toUser(doc: any): User {
  return {
    id: doc._id.toString(),
    username: doc.username,
    password: doc.password,
    credits: doc.credits,
    role: doc.role ?? "user",
    createdAt: doc.createdAt instanceof Date ? doc.createdAt.toISOString() : doc.createdAt,
  };
}

export async function getUsers(): Promise<User[]> {
  await connectDB();
  const docs = await UserModel.find().lean();
  return docs.map(toUser);
}

export async function createUser(
  username: string,
  password: string,
  initialCredits: number,
  role: "admin" | "user" = "user"
): Promise<User> {
  await connectDB();

  const existing = await UserModel.findOne({ username }).collation({
    locale: "en",
    strength: 2,
  });
  if (existing) {
    throw new Error("Username already exists");
  }

  const doc = await UserModel.create({
    username,
    password,
    credits: initialCredits,
    role,
  });

  return toUser(doc);
}

export async function findUser(username: string): Promise<User | undefined> {
  await connectDB();
  const doc = await UserModel.findOne({ username }).collation({
    locale: "en",
    strength: 2,
  });
  return doc ? toUser(doc) : undefined;
}

export async function validateUser(
  username: string,
  password: string
): Promise<User | null> {
  const user = await findUser(username);
  if (!user) return null;
  return user.password === password ? user : null;
}

export async function resetPassword(
  username: string,
  newPassword: string
): Promise<User | null> {
  await connectDB();
  const doc = await UserModel.findOneAndUpdate(
    { username },
    { $set: { password: newPassword } },
    { new: true, collation: { locale: "en", strength: 2 } }
  );
  return doc ? toUser(doc) : null;
}

export async function changePassword(
  username: string,
  currentPassword: string,
  newPassword: string
): Promise<{ success: boolean; error?: string }> {
  const user = await validateUser(username, currentPassword);
  if (!user) {
    return { success: false, error: "Current password is incorrect" };
  }

  await connectDB();
  await UserModel.updateOne(
    { username },
    { $set: { password: newPassword } },
    { collation: { locale: "en", strength: 2 } }
  );
  return { success: true };
}

export async function addCredit(
  username: string,
  amount: number
): Promise<User | null> {
  await connectDB();
  const doc = await UserModel.findOneAndUpdate(
    { username },
    { $inc: { credits: amount } },
    { new: true, collation: { locale: "en", strength: 2 } }
  );
  return doc ? toUser(doc) : null;
}

export async function deductCredit(
  username: string,
  amount: number
): Promise<{ success: boolean; user?: User; error?: string }> {
  await connectDB();

  const doc = await UserModel.findOne({ username }).collation({
    locale: "en",
    strength: 2,
  });
  if (!doc) return { success: false, error: "User not found" };
  if (doc.credits < amount) {
    return { success: false, error: "Insufficient credits" };
  }

  doc.credits -= amount;
  await doc.save();
  return { success: true, user: toUser(doc) };
}