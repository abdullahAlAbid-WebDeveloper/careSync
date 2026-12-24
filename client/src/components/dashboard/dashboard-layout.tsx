"use client";

import type { ReactNode } from "react";
import { MobileDrawerToggle } from "./sidebar";

interface DashboardLayoutProps {
  title: string;
  children: ReactNode;
  sidebar: ReactNode;
}

export function DashboardLayout({
  title,
  children,
  sidebar,
}: DashboardLayoutProps) {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="flex">
        {/* Sidebar - visible on desktop, hidden on mobile */}
        <aside className="hidden min-h-screen w-64 flex-col border-r border-slate-200 bg-white p-4 lg:flex">
          {sidebar}
        </aside>

        <div className="flex flex-1 flex-col overflow-hidden">
          {/* Header with mobile menu button */}
          <header className="flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
            <h1 className="text-lg font-bold text-slate-900 sm:text-xl">
              {title}
            </h1>
            <MobileDrawerToggle>{sidebar}</MobileDrawerToggle>
          </header>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
