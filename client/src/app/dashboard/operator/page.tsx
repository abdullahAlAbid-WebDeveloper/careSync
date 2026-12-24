"use client";

import { useSession } from "@/lib/auth-client";

export default function OperatorDashboard() {
  const { data: session } = useSession();
  const name = session?.user?.name ?? "Doctor";

  return (
    <div className="pt-6">
      <h2 className="mb-4 text-xl font-medium text-slate-600">
        Operator Dashboard
      </h2>
      <p className="text-slate-500">
        Welcome, {name}. Your role-based dashboard is ready.
      </p>
    </div>
  );
}
