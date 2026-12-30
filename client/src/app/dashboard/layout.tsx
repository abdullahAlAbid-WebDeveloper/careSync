"use client";

import { useSession } from "@/lib/auth-client";
import {
  AdminSidebar,
  MobileDrawerToggle,
  DoctorSidebar,
  PatientSidebar,
} from "@/components/dashboard/sidebar";

type AppRole = "patient" | "doctor" | "admin";

function isAppRole(role: string | undefined): role is AppRole {
  return role === "patient" || role === "doctor" || role === "admin";
}

function renderSidebar(role: AppRole) {
  if (role === "doctor") return <DoctorSidebar />;
  if (role === "admin") return <AdminSidebar />;
  return <PatientSidebar />;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { data: session } = useSession();
  const user = session?.user;
  const role: AppRole = isAppRole(user?.role) ? user.role : "patient";

  const sidebar = renderSidebar(role);

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Sidebar - visible on desktop, drawer on mobile */}
        <aside className="hidden min-h-screen w-64 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
          <span className="mb-4 text-lg font-semibold text-teal-700">
            CareSync
          </span>
          {sidebar}
        </aside>

        <div className="flex flex-1 flex-col overflow-hidden">
          <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
              CareSync Dashboard
            </h1>
            <MobileDrawerToggle>{sidebar}</MobileDrawerToggle>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </div>
  );
}
