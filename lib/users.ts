import fs from "fs";
import path from "path";

// ---------------------------------------------------------------------------
// JSON-file-backed user store. Works fine for local/self-hosted use.
// NOTE: this will NOT persist on serverless hosts (e.g. Vercel) since their
// filesystem is ephemeral/read-only in production — swap this file for a real
// database (Postgres, SQLite, etc.) before deploying there. Nothing outside
// this file needs to change to make that swap; every API route only calls
// the functions below.
//
// Passwords are stored in PLAIN TEXT here for simplicity during development.
// Before any real users use this, hash passwords (e.g. with bcrypt) instead
// of storing/comparing them directly.
// ---------------------------------------------------------------------------

export interface User {
  id: string;
  username: string;
  password: string;
  credits: number;
  createdAt: string;
}

const DATA_FILE = path.join(process.cwd(), "data", "users.json");

function ensureFile() {
  const dir = path.dirname(DATA_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, "[]", "utf-8");
}

export function getUsers(): User[] {
  ensureFile();
  const raw = fs.readFileSync(DATA_FILE, "utf-8");
  try {
    return JSON.parse(raw) as User[];
  } catch {
    return [];
  }
}

function saveUsers(users: User[]) {
  ensureFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2), "utf-8");
}

export function createUser(
  username: string,
  password: string,
  initialCredits: number
): User {
  const users = getUsers();

  if (users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
    throw new Error("Username already exists");
  }

  const newUser: User = {
    id: Date.now().toString(),
    username,
    password,
    credits: initialCredits,
    createdAt: new Date().toISOString(),
  };

  users.push(newUser);
  saveUsers(users);
  return newUser;
}

export function findUser(username: string): User | undefined {
  return getUsers().find(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );
}

export function validateUser(username: string, password: string): User | null {
  const user = findUser(username);
  if (user && user.password === password) return user;
  return null;
}

export function addCredit(username: string, amount: number): User | null {
  const users = getUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );
  if (idx === -1) return null;

  users[idx].credits += amount;
  saveUsers(users);
  return users[idx];
}

export function deductCredit(
  username: string,
  amount: number
): { success: boolean; user?: User; error?: string } {
  const users = getUsers();
  const idx = users.findIndex(
    (u) => u.username.toLowerCase() === username.toLowerCase()
  );

  if (idx === -1) return { success: false, error: "User not found" };
  if (users[idx].credits < amount) {
    return { success: false, error: "Insufficient credits" };
  }

  users[idx].credits -= amount;
  saveUsers(users);
  return { success: true, user: users[idx] };
}