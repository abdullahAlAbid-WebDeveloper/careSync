"use client";

import { Suspense, useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  readHomeFilters,
  SORT_OPTIONS,
  DEPARTMENT_NAMES,
  hasActiveFilters,
  fetchHomeDoctors,
  type DoctorSort,
  type HomeDoctorFilters,
  type HomeDoctorsResult,
} from "@/lib/home-doctors";

const EMPTY_RESULT: HomeDoctorsResult = {
  doctors: [],
  total: 0,
  error: null,
};

function DoctorsSearch() {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<HomeDoctorFilters>(() =>
    readHomeFilters(Object.fromEntries(searchParams.entries())),
  );
  const [result, setResult] = useState<HomeDoctorsResult>(EMPTY_RESULT);
  const [fetchedFor, setFetchedFor] = useState<string | null>(null);

  const filtersKey = JSON.stringify(filters);
  const isLoading = fetchedFor !== filtersKey;

  useEffect(() => {
    let cancelled = false;

    fetchHomeDoctors(filters).then((next) => {
      if (cancelled) return;
      setResult(next);
      setFetchedFor(JSON.stringify(filters));
    });

    return () => {
      cancelled = true;
    };
  }, [filters]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background py-12">
        <div className="max-w-6xl mx-auto px-4">
          <div className="text-center">
            <div className="animate-spin h-16 w-16 border-4 border-teal-600 border-t-transparent rounded-full mx-auto mb-4" />
            <p className="text-slate-600">Loading doctors...</p>
          </div>
        </div>
      </div>
    );
  }

  const doctors = result.doctors;
  const total = result.total;

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-6xl mx-auto px-4">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            Find Doctors
          </h1>
          <p className="text-slate-600 text-lg">
            Search for verified doctors by name, specialty, or location.
          </p>
        </header>

        {/* Search Filters */}
        <section className="mb-8 rounded-lg border p-6 bg-white shadow-sm">
          <form onSubmit={(e) => e.preventDefault()} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="search" className="block text-sm font-medium text-slate-600 mb-2">
                  Search by name
                </label>
                <input
                  id="search"
                  type="text"
                  value={filters.search}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, search: e.target.value.trim() }))
                  }
                  placeholder="Doctor name or keyword"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label htmlFor="department" className="block text-sm font-medium text-slate-600 mb-2">
                  Department
                </label>
                <div className="relative">
                  <select
                    id="department"
                    value={filters.department || ""}
                    onChange={(e) =>
                      setFilters((f) => ({ ...f, department: e.target.value }))
                    }
                    className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none pl-8 bg-white"
                  >
                    <option value="">All Departments</option>
                    {DEPARTMENT_NAMES.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  <svg
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                  >
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </select>
              </div>
              </div>

              <div>
                <label htmlFor="location" className="block text-sm font-medium text-slate-600 mb-2">
                  Location
                </label>
                <input
                  id="location"
                  type="text"
                  value={filters.location}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, location: e.target.value.trim() }))
                  }
                  placeholder="City/Area"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="minFee" className="block text-sm font-medium text-slate-600 mb-2">
                  Min Fee
                </label>
                <input
                  id="minFee"
                  type="number"
                  value={filters.minFee}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, minFee: e.target.value }))
                  }
                  placeholder="0"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label htmlFor="maxFee" className="block text-sm font-medium text-slate-600 mb-2">
                  Max Fee
                </label>
                <input
                  id="maxFee"
                  type="number"
                  value={filters.maxFee}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, maxFee: e.target.value }))
                  }
                  placeholder="∞"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label htmlFor="sort" className="block text-sm font-medium text-slate-600 mb-2">
                  Sort by
                </label>
                <select
                  id="sort"
                  value={filters.sort}
                  onChange={(e) =>
                    setFilters((f) => ({ ...f, sort: e.target.value as DoctorSort }))
                  }
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500 appearance-none"
                >
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <button
                  type="submit"
                  className="w-full bg-teal-600 text-white py-2 rounded hover:bg-teal-700 transition-colors font-medium"
                >
                  Search Doctors
                </button>
              </div>
            </div>
          </form>
        </section>

        {/* Doctors List */}
        {hasActiveFilters(filters) && (
          <p className="mb-4 text-sm text-slate-500">
            Showing {doctors.length} of {total} results
          </p>
        )}

        <section className="space-y-6">
          {doctors.map((doctor) => (
            <div
              key={doctor.id}
              className="p-6 rounded-lg border border-slate-200 hover:border-teal-100 transition-colors bg-white"
            >
              <div className="flex items-center gap-4 mb-4">
                <div className="h-12 w-12 rounded-lg flex-shrink-0">
                  {doctor.image
                    ? doctor.image.startsWith("http")
                      ? (
                          <img
                            src={doctor.image}
                            alt={doctor.name}
                            className="h-full w-full object-cover rounded"
                          />
                        )
                      : (
                          <img
                            src={`data:image/png;base64,${doctor.image}`}
                            alt={doctor.name}
                            className="h-full w-full object-cover rounded"
                          />
                        )
                    : (
                          <div
                            className="h-12 w-12 rounded-lg flex items-center justify-center bg-slate-200 text-slate-400"
                          >
                            {doctor.name.split(" ").map((initial) => initial[0]).join("")}
                          </div>
                        )}
                </div>
                <div className="flex-1 min-w-0">
                  <h3 className="text-xl font-medium text-slate-900 line-clamp-2">
                    {doctor.name}
                  </h3>
                  <p className="text-slate-500 text-sm line-clamp-1">
                    {doctor.clinic || "Private Practice"}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-teal-600 font-medium">Specialty:</p>
                  <p className="text-slate-500">{doctor.specialty}</p>
                </div>
                <div>
                  <p className="text-teal-600 font-medium">Department:</p>
                  <p className="text-slate-500">{doctor.department?.name || "Not specified"}</p>
                </div>
                <div>
                  <p className="text-teal-600 font-medium">Fee:</p>
                  <p className="text-teal-600 font-bold">৳ {doctor.fee}</p>
                </div>
                <div>
                  <p className="text-teal-600 font-medium">Experience:</p>
                  <p className="text-slate-500">{doctor.experience} years</p>
                </div>
              </div>

              <div className="mt-4 pt-4 border-t border-slate-200/50">
                <Rating rating={doctor.rating} />
                <Link
                  href={`/doctors/${doctor.id}`}
                  className="mt-2 inline-block text-teal-600 hover:underline text-sm"
                >
                  View Profile
                </Link>
              </div>
            </div>
          ))}

          {/* No results state */}
          {doctors.length === 0 && !hasActiveFilters(filters) && (
            <div className="col-span-full text-center py-12">
              <p className="text-slate-500">No doctors found. Try adjusting your search filters.</p>
            </div>
          )}

          {/* Pagination */}
          {total > doctors.length && (
            <div className="pt-8 border-t border-slate-200/50 flex justify-center">
              <p className="text-slate-500">Showing {doctors.length} of {total} doctors</p>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/* Rating component */
function Rating({ rating }: { rating: number }) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 !== 0;
  const emptyStars = 5 - Math.ceil(rating);

  const stars = [];
  for (let i = 0; i < 5; i++) {
    if (i < fullStars) {
      stars.push(<svg key={i} className="h-4 w-4 text-teal-500" viewBox="0 0 20 20" fill="currentColor"><path d="M9.05 4.9l1.42 1.42L15 6.6l-2.32 2.32 1.42 1.42L19.5 10l-2.45 2.45L15 14.38l-2.32 2.32L6.6 18l-1.42 1.42L10 15.37 5.42 8.95L4.59 10.93l-2.32-2.32L1.42 14.82l1.42 1.42L4.9 15 1.69 11.53l-2.32-2.32L9.05 4.9z"/></svg>);
    } else if (i === fullStars && hasHalfStar) {
      stars.push(<svg key={i} className="h-4 w-4 text-teal-500" viewBox="0 0 20 20" fill="currentColor"><path d="M9.05 4.9l1.42 1.42L15 6.6l-2.32 2.32 1.42 1.42L19.5 10l-2.45 2.45L15 14.38l-2.32 2.32L6.6 18l-1.42 1.42L10 15.37 5.42 8.95L4.59 10.93l-2.32-2.32L1.42 14.82l1.42 1.42L4.9 15 1.69 11.53l-2.32-2.32L9.05 4.9z"/></svg>);
    } else {
      stars.push(<svg key={i} className="h-4 w-4 text-teal-200" viewBox="0 0 20 20" fill="currentColor"><path d="M20 9.5c0-2.48-.92-4.8-2.5-6.5L6.5 1c-.79-.37-1.82.15-2.5.85l-1.17 2.28.92 2.17L1 10l7.15 4.85.92-2.17-1.17-2.28c-.68-.7-1.72-.85-2.5-.85S5 7.02 5 9.5 5.92 11 7 11c1.28 0 2.34-.97 2.5-2.25l1.15-2.27.92 2.17L19 10l-2.08-1.39zM7 15C7 16.1 8.1 17 9.2 17h5.6c1.1 0 2.2-.9 2.2-2s-.9-2-2-2h-5.6c-.1 0-.2.05-.3.1l-.87 2.5z"/></svg>);
    }
  }

  return <div className="flex text-slate-400 text-sm">{stars}</div>;
}

export default function DoctorsPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-background py-12">
          <div className="max-w-6xl mx-auto px-4 text-center text-slate-500">
            Loading doctors...
          </div>
        </div>
      }
    >
      <DoctorsSearch />
    </Suspense>
  );
}