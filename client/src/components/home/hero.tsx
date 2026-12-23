import type { ReactNode } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarCheck,
  Clock,
  MapPin,
  Search,
  ShieldCheck,
  Stethoscope,
  Video,
} from "lucide-react";

import {
  DEPARTMENT_NAMES,
  SORT_OPTIONS,
  hasActiveFilters,
  readHomeFilters,
  type HomeDoctorFilters,
  type RawSearchParams,
} from "@/lib/home-doctors";

const INPUT_CLASSES =
  "h-12 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20";

const LABEL_CLASSES =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500";

const POPULAR_DEPARTMENTS = ["Cardiology", "Pediatrics", "Dermatology"];

/**
 * Static hero content. The search form is passed in separately so that
 * it can read URL params inside a Suspense boundary.
 */
export function HomeHero({ searchForm }: { searchForm: ReactNode }) {
  return (
    <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-teal-50 via-white to-sky-50">
      {/* Soft decorative circles */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-teal-200/40 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-sky-200/40 blur-3xl"
      />

      <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-24">
        <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/80 px-3 py-1.5 text-xs font-semibold text-teal-700 shadow-sm">
              <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              Verified doctors across Bangladesh
            </span>

            <h1 className="mt-5 text-4xl font-bold leading-tight tracking-tight text-slate-900 sm:text-5xl lg:text-6xl">
              Find the right doctor.{" "}
              <span className="text-teal-600">Book care</span> that fits your
              day.
            </h1>

            <p className="mt-5 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">
              Search verified specialists by department, city, or consultation
              fee. Book an online or in-person slot, pay securely, and manage
              your health records in one place.
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Admin-verified profiles
              </span>
              <span className="inline-flex items-center gap-2">
                <Video className="h-4 w-4 text-teal-600" aria-hidden="true" />
                Online &amp; in-person visits
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Popular:
              </span>
              {POPULAR_DEPARTMENTS.map((department) => (
                <Link
                  key={department}
                  href={`/?department=${encodeURIComponent(department)}#doctors`}
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-teal-300 hover:text-teal-700"
                >
                  {department}
                </Link>
              ))}
            </div>
          </div>

          {/* Decorative care preview card */}
          <div className="relative hidden lg:block">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xl shadow-teal-900/5">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-600">
                    Your care journey
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    Simple, secure, connected
                  </h2>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-teal-50 text-teal-600">
                  <Stethoscope className="h-5 w-5" aria-hidden="true" />
                </span>
              </div>

              <div className="mt-6 space-y-4">
                <div className="flex gap-3 rounded-2xl bg-slate-50 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-600 shadow-sm">
                    <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Choose a convenient slot
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      Your selected slot is held for 15 minutes while you
                      complete payment.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 rounded-2xl bg-slate-50 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-600 shadow-sm">
                    <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Pay securely in BDT
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      The fee comes directly from the doctor&apos;s profile and
                      is confirmed by our payment server.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3 rounded-2xl bg-slate-50 p-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-teal-600 shadow-sm">
                    <Clock className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      Meet your doctor
                    </p>
                    <p className="mt-0.5 text-xs leading-5 text-slate-500">
                      Join an online consultation or visit the clinic, then
                      receive notes and prescriptions digitally.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Search and filter form */}
        <div className="mt-10 lg:mt-12">{searchForm}</div>
      </div>
    </section>
  );
}

/**
 * Beginner-friendly search form. It uses a normal HTML GET form, so
 * submitting it simply puts the filters in the URL query string.
 */
export function HeroSearchForm({ filters }: { filters: HomeDoctorFilters }) {
  return (
    <form
      method="get"
      action="/#doctors"
      className="rounded-3xl border border-slate-200 bg-white p-4 shadow-xl shadow-teal-900/5 sm:p-6"
      aria-label="Search doctors"
    >
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr_auto]">
        <div>
          <label htmlFor="hero-search" className={LABEL_CLASSES}>
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="hero-search"
              name="search"
              type="search"
              defaultValue={filters.search}
              placeholder="Doctor, specialty or condition"
              className={`${INPUT_CLASSES} pl-10`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="hero-department" className={LABEL_CLASSES}>
            Department
          </label>
          <select
            id="hero-department"
            name="department"
            defaultValue={filters.department}
            className={INPUT_CLASSES}
          >
            <option value="">All departments</option>
            {DEPARTMENT_NAMES.map((department) => (
              <option key={department} value={department}>
                {department}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="hero-location" className={LABEL_CLASSES}>
            City or area
          </label>
          <div className="relative">
            <MapPin
              className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="hero-location"
              name="location"
              type="text"
              defaultValue={filters.location}
              placeholder="e.g. Dhanmondi, Dhaka"
              className={`${INPUT_CLASSES} pl-10`}
            />
          </div>
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-6 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-teal-700 lg:w-auto"
          >
            Search doctors
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Extra filters shown below the main search row */}
      <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="w-full sm:w-36">
          <label htmlFor="hero-min-fee" className={LABEL_CLASSES}>
            Min fee (BDT)
          </label>
          <input
            id="hero-min-fee"
            name="minFee"
            type="number"
            min={0}
            step={50}
            defaultValue={filters.minFee}
            placeholder="0"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        <div className="w-full sm:w-36">
          <label htmlFor="hero-max-fee" className={LABEL_CLASSES}>
            Max fee (BDT)
          </label>
          <input
            id="hero-max-fee"
            name="maxFee"
            type="number"
            min={0}
            step={50}
            defaultValue={filters.maxFee}
            placeholder="Any"
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
          />
        </div>

        <div className="w-full sm:w-48">
          <label htmlFor="hero-sort" className={LABEL_CLASSES}>
            Sort by
          </label>
          <select
            id="hero-sort"
            name="sort"
            defaultValue={filters.sort}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none transition focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {hasActiveFilters(filters) && (
          <Link
            href="/#doctors"
            className="inline-flex h-10 items-center px-3 text-sm font-medium text-teal-700 underline-offset-4 hover:underline"
          >
            Clear filters
          </Link>
        )}
      </div>
    </form>
  );
}

/**
 * Reads the current URL params on the server and fills the form with them.
 */
export async function HeroSearchWithParams({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = readHomeFilters(await searchParams);
  return <HeroSearchForm filters={filters} />;
}
