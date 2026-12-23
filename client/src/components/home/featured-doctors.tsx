import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CircleAlert,
  MapPin,
  RefreshCw,
  Search,
  Star,
} from "lucide-react";

import {
  SORT_OPTIONS,
  fetchHomeDoctors,
  hasActiveFilters,
  readHomeFilters,
  type HomeDoctorFilters,
  type PublicDoctor,
  type RawSearchParams,
} from "@/lib/home-doctors";

function getInitials(name: string): string {
  const cleanName = name.replace(/^dr\.?\s+/i, "");
  const parts = cleanName.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "DR";

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatFee(fee: number): string {
  return `BDT ${fee.toLocaleString("en-US")}`;
}

function getActiveFilterLabels(filters: HomeDoctorFilters): string[] {
  const labels: string[] = [];

  if (filters.search) labels.push(`Search: "${filters.search}"`);
  if (filters.department) labels.push(`Department: ${filters.department}`);
  if (filters.location) labels.push(`Location: ${filters.location}`);
  if (filters.minFee) labels.push(`Min fee: BDT ${filters.minFee}`);
  if (filters.maxFee) labels.push(`Max fee: BDT ${filters.maxFee}`);

  if (filters.sort !== "rating_desc") {
    const sortOption = SORT_OPTIONS.find(
      (option) => option.value === filters.sort,
    );
    labels.push(`Sort: ${sortOption?.label ?? filters.sort}`);
  }

  return labels;
}

function DoctorCard({ doctor }: { doctor: PublicDoctor }) {
  return (
    <article className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-base font-bold text-teal-700">
          {getInitials(doctor.name)}
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
          <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
          Verified
        </span>
      </div>

      <div className="mt-4 flex-1">
        <h3 className="text-lg font-bold text-slate-900">{doctor.name}</h3>
        <p className="mt-0.5 text-sm font-medium text-teal-700">
          {doctor.specialty}
        </p>

        <div className="mt-3 space-y-2 text-sm text-slate-600">
          <p className="flex items-start gap-2">
            <Building2
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>{doctor.clinic}</span>
          </p>
          <p className="flex items-start gap-2">
            <MapPin
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>{doctor.location}</span>
          </p>
        </div>

        {doctor.bio && (
          <p className="mt-3 line-clamp-2 text-xs leading-5 text-slate-500">
            {doctor.bio}
          </p>
        )}
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
          <Star
            className="h-4 w-4 fill-amber-400 text-amber-400"
            aria-hidden="true"
          />
          {doctor.rating > 0 ? doctor.rating.toFixed(1) : "New"}
        </span>
        <span className="text-xs text-slate-500">
          {doctor.experience} yrs experience
        </span>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs text-slate-500">Consultation fee</p>
          <p className="text-base font-bold text-slate-900">
            {formatFee(doctor.fee)}
          </p>
        </div>
        <Link
          href={`/doctors/${doctor.id}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-teal-700"
        >
          View slots
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Link>
      </div>
    </article>
  );
}

function EmptyDoctorsState() {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
      <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        <Search className="h-5 w-5" aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-lg font-semibold text-slate-900">
        No doctors match these filters
      </h3>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
        Try a different department, city, or fee range, or clear the filters to
        see all featured specialists.
      </p>
      <Link
        href="/#doctors"
        className="mt-5 inline-flex items-center rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
      >
        Clear filters
      </Link>
    </div>
  );
}

/**
 * Reads the URL filters, fetches doctors from Express, and renders the
 * featured doctors section. This runs inside a Suspense boundary on the page.
 */
export async function FeaturedDoctors({
  searchParams,
}: {
  searchParams: Promise<RawSearchParams>;
}) {
  const filters = readHomeFilters(await searchParams);
  const result = await fetchHomeDoctors(filters);
  const filtersAreActive = hasActiveFilters(filters);
  const filterLabels = getActiveFilterLabels(filters);

  return (
    <section id="doctors" className="bg-slate-50 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
              {filtersAreActive ? "Search results" : "Featured specialists"}
            </p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              {filtersAreActive
                ? "Doctors matching your search"
                : "Top-rated verified doctors"}
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
              {filtersAreActive
                ? "These doctors match the filters in your URL. Adjust the search or clear filters to explore more specialists."
                : "Every profile below is approved by our admin team. Use the search and filters above to narrow down by department, location, or fee."}
            </p>
          </div>

          {!result.error && (
            <p className="shrink-0 text-sm text-slate-500">
              Showing{" "}
              <span className="font-semibold text-slate-800">
                {result.doctors.length}
              </span>{" "}
              of {result.total} doctor{result.total === 1 ? "" : "s"}
            </p>
          )}
        </div>

        {filterLabels.length > 0 && (
          <div className="mt-5 flex flex-wrap items-center gap-2">
            {filterLabels.map((label) => (
              <span
                key={label}
                className="rounded-full border border-teal-200 bg-teal-50 px-3 py-1 text-xs font-medium text-teal-800"
              >
                {label}
              </span>
            ))}
            <Link
              href="/#doctors"
              className="text-xs font-semibold text-teal-700 underline-offset-4 hover:underline"
            >
              Clear all
            </Link>
          </div>
        )}

        <div className="mt-8">
          {result.error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-red-600">
                <CircleAlert className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-4 text-lg font-semibold text-red-900">
                Could not load doctors
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-red-700">
                {result.error}
              </p>
              <Link
                href="/#doctors"
                className="mt-5 inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-red-700"
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Try again
              </Link>
            </div>
          ) : result.doctors.length === 0 ? (
            <EmptyDoctorsState />
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {result.doctors.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** Loading placeholder shown while the filtered doctor list is fetched. */
export function FeaturedDoctorsSkeleton() {
  return (
    <section id="doctors" className="bg-slate-50 py-20" aria-busy="true">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="h-3 w-36 animate-pulse rounded bg-slate-200" />
        <div className="mt-3 h-9 w-72 animate-pulse rounded bg-slate-200" />
        <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded bg-slate-200" />

        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div className="flex items-center justify-between">
                <div className="h-14 w-14 animate-pulse rounded-2xl bg-slate-200" />
                <div className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
              </div>
              <div className="mt-4 h-5 w-40 animate-pulse rounded bg-slate-200" />
              <div className="mt-2 h-4 w-28 animate-pulse rounded bg-slate-200" />
              <div className="mt-5 space-y-2">
                <div className="h-4 w-full animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
              </div>
              <div className="mt-6 h-10 w-full animate-pulse rounded-xl bg-slate-200" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading doctors...</span>
      </div>
    </section>
  );
}
