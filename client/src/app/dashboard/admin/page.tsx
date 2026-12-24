"use client";

import { useSession } from "@/lib/auth-client";

export default function AdminDashboard() {
  const { data: session } = useSession();
  const name = session?.user?.name ?? "Admin";

  return (
    <div className="pt-6">
      <h2 className="mb-4 text-xl font-medium text-slate-600">
        Admin Dashboard
      </h2>
      <p className="text-slate-500">Welcome, {name}. Admin panel is ready.</p>
    </div>
  );
}
