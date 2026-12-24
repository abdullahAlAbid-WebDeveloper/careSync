"use client";

import { useState, type ComponentType, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calendar,
  FileText,
  Heart,
  Menu,
  Shield,
  Users,
  X,
} from "lucide-react";

interface SidebarItem {
  href: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
}

const patientItems: SidebarItem[] = [
  { href: "/dashboard/patient", label: "Overview", icon: Heart },
  { href: "/dashboard/patient/appointments", label: "Appointments", icon: Calendar },
  { href: "/dashboard/patient/payment-history", label: "Payment History", icon: FileText },
  { href: "/dashboard/patient/saved-doctors", label: "Saved Doctors", icon: Heart },
  { href: "/dashboard/patient/profile", label: "Profile", icon: Users },
];

const operatorItems: SidebarItem[] = [
  { href: "/dashboard/operator", label: "Overview", icon: Heart },
  { href: "/dashboard/operator/schedule", label: "Schedule & Slots", icon: Calendar },
  { href: "/dashboard/operator/patient-queue", label: "Patient Queue", icon: Users },
  { href: "/dashboard/operator/prescriptions", label: "Prescriptions", icon: FileText },
  { href: "/dashboard/operator/analytics", label: "Analytics", icon: Shield },
];

const adminItems: SidebarItem[] = [
  { href: "/dashboard/admin", label: "Overview", icon: Shield },
  { href: "/dashboard/admin/overview", label: "Admin Overview", icon: Shield },
  { href: "/dashboard/admin/doctors", label: "Doctor Applications", icon: Users },
  { href: "/dashboard/admin/users", label: "Users & Roles", icon: Users },
  { href: "/dashboard/admin/departments", label: "Departments", icon: Users },
  { href: "/dashboard/admin/bookings", label: "Bookings", icon: Calendar },
  { href: "/dashboard/admin/transactions", label: "Transactions", icon: FileText },
];

function SidebarLinks({ items }: { items: SidebarItem[] }) {
  const pathname = usePathname();

  return (
    <nav className="space-y-1">
      {items.map((item) => {
        const isActive = pathname === item.href;
        const Icon = item.icon;

        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              isActive
                ? "bg-teal-50 text-teal-700"
                : "text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Icon className="h-4 w-4" />
            <span>{item.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function PatientSidebar() {
  return <SidebarLinks items={patientItems} />;
}

export function OperatorSidebar() {
  return <SidebarLinks items={operatorItems} />;
}

export function AdminSidebar() {
  return <SidebarLinks items={adminItems} />;
}

export function MobileDrawerToggle({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open navigation menu"
        aria-expanded={open}
        className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
        >
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 flex h-full w-64 max-w-[80%] flex-col bg-white p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-slate-900">
                Navigation
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close navigation menu"
                className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div onClick={() => setOpen(false)}>{children}</div>
          </div>
        </div>
      )}
    </>
  );
}
