import type { ReactNode } from "react";
import Link from "next/link";
import {
  CalendarCheck,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
} from "lucide-react";

interface AuthShellProps {
  eyebrow: string;
  title: string;
  description: string;
  bullets: { title: string; description: string }[];
  children: ReactNode;
}

const BULLET_ICONS = [Stethoscope, CalendarCheck, ShieldCheck];

export function AuthShell({
  eyebrow,
  title,
  description,
  bullets,
  children,
}: AuthShellProps) {
  return (
    <section className="bg-gradient-to-br from-slate-50 via-white to-teal-50 py-12 lg:py-16">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5 lg:grid-cols-[0.95fr_1.05fr]">
          {/* Left promotional panel */}
          <aside className="relative hidden overflow-hidden bg-gradient-to-br from-teal-600 to-cyan-700 p-10 text-white lg:flex lg:flex-col lg:justify-between">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl"
            />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -bottom-16 -left-16 h-56 w-56 rounded-full bg-cyan-300/20 blur-2xl"
            />

            <div className="relative">
              <Link href="/" className="inline-flex items-center gap-2.5">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 text-white">
                  <HeartPulse className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="text-xl font-bold tracking-tight">
                  Care<span className="text-teal-200">Sync</span>
                </span>
              </Link>

              <h2 className="mt-10 text-3xl font-bold leading-tight">
                Your health, one login away.
              </h2>
              <p className="mt-3 text-sm leading-6 text-teal-50">
                Manage appointments, payments, prescriptions, and consultation
                notes from one secure account.
              </p>

              <ul className="mt-8 space-y-5">
                {bullets.map((bullet, index) => {
                  const Icon = BULLET_ICONS[index % BULLET_ICONS.length];

                  return (
                    <li key={bullet.title} className="flex gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
                        <Icon className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div>
                        <p className="text-sm font-semibold">
                          {bullet.title}
                        </p>
                        <p className="mt-0.5 text-xs leading-5 text-teal-50">
                          {bullet.description}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="relative mt-10 rounded-xl border border-white/20 bg-white/10 p-4 text-xs leading-5 text-teal-50">
              <span className="font-semibold text-white">Emergency?</span>{" "}
              Call <span className="font-bold text-white">999</span> or go to
              the nearest emergency department. CareSync is not an emergency
              service.
            </div>
          </aside>

          {/* Form panel */}
          <div className="p-6 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
              {eyebrow}
            </p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {description}
            </p>

            <div className="mt-6">{children}</div>
          </div>
        </div>
      </div>
    </section>
  );
}
