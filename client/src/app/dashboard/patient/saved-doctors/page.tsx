"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Clock,
  Heart,
  MapPin,
  Star,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  fetchSavedDoctors,
  getApiErrorMessage,
  unsaveDoctor,
  type SavedDoctor,
} from "@/lib/api-client";

const PAGE_SIZE = 6;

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

function formatSavedDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";

  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function PatientSavedDoctorsPage() {
  const [doctors, setDoctors] = useState<SavedDoctor[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [removingId, setRemovingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchSavedDoctors({ skip: (page - 1) * PAGE_SIZE, limit: PAGE_SIZE })
      .then((data) => {
        if (cancelled) return;
        setDoctors(data.savedDoctors);
        setTotal(data.pagination.total);
        setTotalPages(data.pagination.totalPages);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load your saved doctors.",
        );
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  function handleRefresh() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function goToPage(nextPage: number) {
    setLoading(true);
    setError(null);
    setPage(nextPage);
  }

  async function handleRemove(doctor: SavedDoctor) {
    setRemovingId(doctor.id);

    try {
      await unsaveDoctor(doctor.id);
      toast.success(`Removed ${doctor.name} from saved doctors.`);

      setLoading(true);
      setError(null);

      if (doctors.length === 1 && page > 1) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((key) => key + 1);
      }
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to remove saved doctor."),
      );
    } finally {
      setRemovingId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Saved Doctors</h2>
        <p className="text-sm text-slate-500">
          Loading your saved doctors...
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-60 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Saved Doctors
        </h2>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={handleRefresh}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-slate-600">Saved Doctors</h2>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={loading}
            onClick={handleRefresh}
          >
            Refresh
          </Button>
          <Link
            href="/#doctors"
            className="inline-flex h-9 items-center rounded-md bg-teal-600 px-3 text-sm font-medium text-white transition-colors hover:bg-teal-700"
          >
            Browse doctors
          </Link>
        </div>
      </div>
      <p className="mb-4 text-sm text-slate-500">
        Keep your trusted specialists handy and book a slot when you need one.
      </p>

      {doctors.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-teal-600">
            <Heart className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-lg font-semibold text-slate-900">
            No saved doctors yet
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Open a doctor&apos;s profile and choose Save doctor to keep them
            here for quick booking.
          </p>
          <Link
            href="/#doctors"
            className="mt-4 inline-flex items-center rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            Find a doctor
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            {doctors.map((doctor) => {
              const savedDate = formatSavedDate(doctor.savedAt);

              return (
                <Card key={doctor.id} className="flex flex-col p-5">
                  <div className="flex items-start gap-3">
                    <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-sm font-bold text-teal-700">
                      {getInitials(doctor.name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-base font-semibold text-slate-900">
                        {doctor.name}
                      </h3>
                      <p className="mt-0.5 text-sm font-medium text-teal-700">
                        {doctor.specialty}
                        {doctor.department
                          ? ` · ${doctor.department.name}`
                          : ""}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                          {doctor.rating > 0
                            ? doctor.rating.toFixed(1)
                            : "New doctor"}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          {doctor.experience} yrs experience
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 space-y-2 text-sm text-slate-600">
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

                  <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-xs text-slate-500">Consultation fee</p>
                      <p className="font-semibold text-slate-900">
                        {formatFee(doctor.fee)}
                      </p>
                    </div>
                    {savedDate && (
                      <p className="text-right text-xs text-slate-400">
                        Saved {savedDate}
                      </p>
                    )}
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Link
                      href={`/doctors/${encodeURIComponent(doctor.id)}`}
                      className="inline-flex h-9 flex-1 items-center justify-center rounded-md bg-teal-600 px-3 text-sm font-medium text-white transition-colors hover:bg-teal-700"
                    >
                      View &amp; book
                    </Link>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-red-700 hover:bg-red-50"
                      disabled={removingId === doctor.id}
                      onClick={() => void handleRemove(doctor)}
                    >
                      <Heart className="mr-1.5 h-4 w-4" aria-hidden="true" />
                      {removingId === doctor.id ? "Removing..." : "Remove"}
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
              <p>
                Page {page} of {totalPages} · {total} saved doctor
                {total === 1 ? "" : "s"}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page <= 1 || loading}
                  onClick={() => goToPage(Math.max(1, page - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={page >= totalPages || loading}
                  onClick={() => goToPage(Math.min(totalPages, page + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
