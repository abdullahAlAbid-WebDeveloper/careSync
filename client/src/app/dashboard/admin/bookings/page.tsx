"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  cancelAdminBooking,
  fetchAdminBookings,
  getApiErrorMessage,
  type AdminBooking,
  type AdminPagination,
  type AppointmentStatus,
} from "@/lib/api-client";

const PAGE_SIZE = 10;

const EMPTY_PAGINATION: AdminPagination = {
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 0,
  skip: 0,
};

const STATUS_OPTIONS: AppointmentStatus[] = [
  "pending",
  "confirmed",
  "in-progress",
  "completed",
  "cancelled",
];

function statusClass(status: AppointmentStatus): string {
  switch (status) {
    case "confirmed":
    case "completed":
      return "bg-green-100 text-green-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-teal-100 text-teal-800";
  }
}

export default function AdminBookingsPage() {
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [pagination, setPagination] =
    useState<AdminPagination>(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "">("");
  const [page, setPage] = useState(1);
  const [cancelTarget, setCancelTarget] = useState<AdminBooking | null>(null);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchAdminBookings({
      search: query || undefined,
      status: statusFilter || undefined,
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;
        setBookings(data.bookings);
        setPagination(data.pagination);

        const maxPage = Math.max(1, data.pagination.totalPages);
        if (page > maxPage) {
          setPage(maxPage);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load bookings.",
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
  }, [query, statusFilter, page, reloadKey]);

  function refreshBookings() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);
    setQuery(searchInput.trim());
    setPage(1);
  }

  function handleClearSearch() {
    setLoading(true);
    setError(null);
    setSearchInput("");
    setQuery("");
    setPage(1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage === page) return;
    setLoading(true);
    setError(null);
    setPage(nextPage);
  }

  function closeCancelDialog() {
    if (cancelling) return;
    setCancelTarget(null);
    setCancelError(null);
  }

  async function handleCancel() {
    if (!cancelTarget) return;

    setCancelling(true);
    setCancelError(null);

    try {
      await cancelAdminBooking(cancelTarget.id);
      toast.success("Booking cancelled.");
      setCancelTarget(null);
      refreshBookings();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        "Failed to cancel booking.",
      );
      setCancelError(message);
      toast.error(message);
    } finally {
      setCancelling(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Bookings</h2>
        <p className="text-sm text-slate-500">Loading bookings...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-12 animate-pulse rounded-md bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">Bookings</h2>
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
            onClick={refreshBookings}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = pagination.page || page;

  return (
    <div className="pt-6">
      <h2 className="mb-4 text-xl font-medium text-slate-600">Bookings</h2>

      <div className="mb-4 flex flex-wrap items-end gap-2">
        <form onSubmit={handleSearch} className="flex flex-wrap items-center gap-2">
          <label htmlFor="bookings-search" className="sr-only">
            Search bookings
          </label>
          <Input
            id="bookings-search"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            placeholder="Search patient, doctor or clinic"
            className="max-w-xs"
          />
          <Button type="submit" size="sm">
            Search
          </Button>
          {(searchInput || query) && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleClearSearch}
            >
              Clear
            </Button>
          )}
        </form>

        <div>
          <label htmlFor="bookings-status" className="sr-only">
            Filter by status
          </label>
          <select
            id="bookings-status"
            value={statusFilter}
            onChange={(event) => {
              setLoading(true);
              setError(null);
              setStatusFilter(event.target.value as AppointmentStatus | "");
              setPage(1);
            }}
            className="h-9 rounded-md border border-input bg-background px-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Patient</th>
              <th className="px-4 py-3 font-medium">Doctor</th>
              <th className="px-4 py-3 font-medium">Clinic</th>
              <th className="px-4 py-3 font-medium">Schedule</th>
              <th className="px-4 py-3 font-medium">Mode</th>
              <th className="px-4 py-3 font-medium">Fee (BDT)</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((booking) => (
              <tr
                key={booking.id}
                className="border-b border-slate-100 last:border-0"
              >
                <td className="px-4 py-3">
                  <span className="block font-medium text-slate-700">
                    {booking.patientName}
                  </span>
                  <span className="block text-xs text-slate-500">
                    {booking.patientEmail || "No email"}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {booking.doctorName}
                </td>
                <td className="px-4 py-3 text-slate-600">{booking.clinic}</td>
                <td className="px-4 py-3 text-slate-600">
                  <span className="block">{booking.startAtDhaka}</span>
                  <span className="block text-xs text-slate-400">
                    to {booking.endAtDhaka}
                  </span>
                </td>
                <td className="px-4 py-3 text-slate-600">{booking.mode}</td>
                <td className="px-4 py-3 tabular-nums text-slate-600">
                  {booking.fee}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusClass(
                      booking.status,
                    )}`}
                  >
                    {booking.status}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {booking.status === "cancelled" ||
                  booking.status === "completed" ? (
                    <span className="text-xs text-slate-400">—</span>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      onClick={() => {
                        setCancelTarget(booking);
                        setCancelError(null);
                      }}
                    >
                      Cancel
                    </Button>
                  )}
                </td>
              </tr>
            ))}
            {bookings.length === 0 && (
              <tr>
                <td
                  colSpan={8}
                  className="px-4 py-8 text-center text-sm text-slate-400"
                >
                  {query || statusFilter
                    ? "No bookings matched your filters."
                    : "No bookings yet."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span>
          Page {currentPage} of {totalPages} ({pagination.total} bookings)
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handlePageChange(page - 1)}
            disabled={page <= 1}
          >
            Previous
          </Button>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => handlePageChange(page + 1)}
            disabled={page >= totalPages}
          >
            Next
          </Button>
        </div>
      </div>

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-booking-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeCancelDialog}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="cancel-booking-title"
              className="text-lg font-semibold text-slate-900"
            >
              Cancel booking
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Cancel the booking for{" "}
              <span className="font-medium text-slate-800">
                {cancelTarget.patientName}
              </span>{" "}
              with{" "}
              <span className="font-medium text-slate-800">
                {cancelTarget.doctorName}
              </span>
              ? The slot will be released if it is still in the future.
            </p>

            {cancelError && (
              <div
                role="alert"
                className="mt-3 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {cancelError}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeCancelDialog}
                disabled={cancelling}
              >
                Keep booking
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleCancel()}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling..." : "Cancel booking"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
