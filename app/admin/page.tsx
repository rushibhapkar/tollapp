"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { UserPlus, Wallet, RefreshCw, LogOut } from "lucide-react";
interface User {
  id: string;
  username: string;
  credits: number;
  createdAt: string;
}

export default function AdminPage() {
  
  const router = useRouter();

  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const [newUser, setNewUser] = useState({
    username: "",
    password: "",
    initialCredits: "0",
  });

  const [creditAmounts, setCreditAmounts] = useState<Record<string, string>>({});
  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      router.push("/login");
    }
  };
  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users");
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to load users");
      setUsers(data.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setError(null);

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: newUser.username,
          password: newUser.password,
          initialCredits: newUser.initialCredits,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to create user");

      setNewUser({ username: "", password: "", initialCredits: "0" });
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setCreating(false);
    }
  };

  const handleAddCredit = async (username: string) => {
    const amount = Number(creditAmounts[username]);
    if (!amount || amount <= 0) return;

    setError(null);
    try {
      const res = await fetch("/api/admin/credit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error ?? "Failed to add credit");

      setCreditAmounts((prev) => ({ ...prev, [username]: "" }));
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 md:p-8 font-sans text-gray-800">
      <div className="max-w-3xl mx-auto space-y-6">
<div className="flex items-start justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Admin — User Management</h1>
            <p className="text-sm text-gray-500">
              Create user accounts and manage their download credits.
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 px-3 py-2 text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 rounded-xl transition"
          >
            <LogOut size={16} />
            Logout
          </button>
        </div>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-xl px-4 py-2">
            {error}
          </p>
        )}

        {/* Create User Form */}
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-gray-100 space-y-4">
          <div className="flex items-center gap-2 text-indigo-600 font-medium text-sm">
            <UserPlus size={16} />
            <span>Create New User</span>
          </div>

          <form onSubmit={handleCreateUser} className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Username</label>
              <input
                type="text"
                required
                value={newUser.username}
                onChange={(e) => setNewUser({ ...newUser, username: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">Password</label>
              <input
                type="text"
                required
                value={newUser.password}
                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-medium text-gray-500 mb-1 block">
                Initial Credit (₹)
              </label>
              <input
                type="number"
                min="0"
                value={newUser.initialCredits}
                onChange={(e) => setNewUser({ ...newUser, initialCredits: e.target.value })}
                className="w-full px-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-indigo-500 bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={creating}
              className="md:col-span-3 px-6 py-2.5 bg-[#5B47FB] hover:bg-indigo-700 disabled:opacity-60 text-white font-medium rounded-xl transition"
            >
              {creating ? "Creating..." : "Create User"}
            </button>
          </form>
        </div>

        {/* Users Table */}
        <div className="bg-white rounded-2xl border border-gray-100 shadow-sm p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-indigo-600 font-medium text-sm">
              <Wallet size={16} />
              <span>All Users</span>
            </div>
            <button
              onClick={loadUsers}
              className="text-gray-400 hover:text-gray-600 transition"
              title="Refresh"
            >
              <RefreshCw size={16} />
            </button>
          </div>

          {loading ? (
            <p className="text-sm text-gray-400">Loading...</p>
          ) : users.length === 0 ? (
            <p className="text-sm text-gray-400">No users yet — create one above.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-gray-100 text-xs font-semibold text-gray-400">
                    <th className="py-2">Username</th>
                    <th className="py-2">Credits (₹)</th>
                    <th className="py-2">Created</th>
                    <th className="py-2">Add Credit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50 text-sm">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-3 font-medium">{u.username}</td>
                      <td className="py-3">₹{u.credits}</td>
                      <td className="py-3 text-gray-500">
                        {new Date(u.createdAt).toLocaleDateString("en-IN")}
                      </td>
                      <td className="py-3">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min="1"
                            placeholder="Amount"
                            value={creditAmounts[u.username] ?? ""}
                            onChange={(e) =>
                              setCreditAmounts((prev) => ({
                                ...prev,
                                [u.username]: e.target.value,
                              }))
                            }
                            className="w-24 px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
                          />
                          <button
                            onClick={() => handleAddCredit(u.username)}
                            className="px-3 py-1.5 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-medium hover:bg-indigo-100 transition"
                          >
                            Add
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}