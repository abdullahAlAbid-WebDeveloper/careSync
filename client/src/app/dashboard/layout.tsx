"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useSession } from "@/lib/auth-client";
import {
  AdminSidebar,
  MobileDrawerToggle,
  OperatorSidebar,
  PatientSidebar,
} from "@/components/dashboard/sidebar";

const ROLE_HOME = {
  patient: "/dashboard/patient",
  operator: "/dashboard/operator",
  admin: "/dashboard/admin",
} as const;

type AppRole = keyof typeof ROLE_HOME;

function isAppRole(role: string | undefined): role is AppRole {
  return role === "patient" || role === "operator" || role === "admin";
}

function renderSidebar(role: AppRole) {
  if (role === "operator") return <OperatorSidebar />;
  if (role === "admin") return <AdminSidebar />;
  return <PatientSidebar />;
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const role: AppRole | null = user
    ? isAppRole(user.role)
      ? user.role
      : "patient"
    : null;

  useEffect(() => {
    if (isPending) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (!role) return;

    const home = ROLE_HOME[role];
    const isAllowed = pathname === home || pathname.startsWith(`${home}/`);

    if (!isAllowed) {
      router.replace(home);
    }
  }, [isPending, user, role, pathname, router]);

  if (isPending || !user || !role) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-slate-500">
        Loading dashboard...
      </div>
    );
  }

  const home = ROLE_HOME[role];
  const isAllowed = pathname === home || pathname.startsWith(`${home}/`);

  if (!isAllowed) {
    return (
      <div className="flex h-screen items-center justify-center text-sm text-slate-500">
        Redirecting to your dashboard...
      </div>
    );
  }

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
