import * as React from "react";
import { usePathname } from "next/navigation";
import { SonnerComponent } from "@/components/ui/sonner";

const NavLinks = [
  { href: "#features", label: "Features" },
  { href: "#doctors", label: "Find Specialists" },
  { href: "#clinics", label: "Clinics & Departments" },
  { href: "#about", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();

  return (
    <nav className="border-b border-border/50 bg-white/95 backdrop-blur-sm shadow-sm sticky top-0 z-50">
      <div className="max-w-7xl mx-auto flex h-16 items-center justify-between px-6">
        <div className="flex items-center gap-3">
          <div className="relative flex-shrink-0 shrink-0 w-10 h-10 rounded-full border-2 border-primary overflow-hidden" />
        </div>

        <div className="hidden md:flex items-center gap-8">
          {NavLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className={`text-sm font-medium ${pathname.includes(link.href.split("#")[1] || link.href) ? "text-primary" : "text-muted-foreground"} hover:text-primary transition-colors`}
            >
              {link.label}
            </a>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <SonnerComponent />
        </div>
      </div>
    </nav>
  );
}