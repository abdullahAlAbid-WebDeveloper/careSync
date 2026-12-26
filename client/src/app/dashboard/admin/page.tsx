"use client";

import Link from "next/link";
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
      <nav className="mb-4">
        <Link
          href="/dashboard/admin/users"
          className="mr-4 font-medium text-teal-600 underline"
        >
          Users & Roles
        </Link>
        <Link
          href="/dashboard/admin/applications"
          className="mr-4 font-medium text-teal-600 underline"
        >
          Doctor Applications
        </Link>
        <Link
          href="/dashboard/admin/department"
          className="mr-4 font-medium text-teal-600 underline"
        >
          Departments
        </Link>
        <Link
          href="/dashboard/admin/bookings"
          className="mr-4 font-medium text-teal-600 underline"
        >
          Bookings
        </Link>
        <Link
          href="/dashboard/admin/transactions"
          className="mr-4 font-medium text-teal-600 underline"
        >
          Transactions
        </Link>
      </nav>
    </div>
  );
}
