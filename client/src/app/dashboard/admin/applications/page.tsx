"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  approveAdminApplication,
  fetchAdminApplications,
  getApiErrorMessage,
  rejectAdminApplication,
  type AdminApplication,
  type AdminPagination,
} from "@/lib/api-client";

const PAGE_SIZE = 10;

type DecisionMode = "approve" | "reject" | null;

const EMPTY_PAGINATION: AdminPagination = {
  total: 0,
  page: 1,
  limit: PAGE_SIZE,
  totalPages: 0,
  skip: 0,
};

function doctorName(application: AdminApplication): string {
  return application.user?.name || "Unknown doctor";
}

function doctorEmail(application: AdminApplication): string {
  return application.user?.email || "No email";
}

export default function DoctorApplicationsPage() {
  const [items, setItems] = useState<AdminApplication[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] =
    useState<AdminPagination>(EMPTY_PAGINATION);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [actionError, setActionError] = useState<string | null>(null);
  const [mode, setMode] = useState<DecisionMode>(null);
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchAdminApplications({
      status: "pending",
      skip: (page - 1) * PAGE_SIZE,
      limit: PAGE_SIZE,
    })
      .then((data) => {
        if (cancelled) return;

        setItems(data.applications);
        setPagination(data.pagination);
        setSelectedId((currentId) => {
          if (
            currentId &&
            data.applications.some((application) => application.id === currentId)
          ) {
            return currentId;
          }
          return data.applications[0]?.id ?? null;
        });
        setMode(null);
        setReason("");
        setActionError(null);

        const maxPage = Math.max(1, data.pagination.totalPages);
        if (page > maxPage) {
          setPage(maxPage);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load doctor applications.",
        );
        setLoadError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  function refreshApplications() {
    setLoading(true);
    setLoadError(null);
    setReloadKey((key) => key + 1);
  }

  function handlePageChange(nextPage: number) {
    if (nextPage < 1 || nextPage === page) return;

    setLoading(true);
    setLoadError(null);
    setPage(nextPage);
  }

  function openApplication(applicationId: string) {
    setSelectedId(applicationId);
    setMode(null);
    setReason("");
    setActionError(null);
  }

  function startDecision(nextMode: Exclude<DecisionMode, null>) {
    setMode(nextMode);
    setActionError(null);
    setReason("");
  }

  function cancelDecision() {
    if (saving) return;
    setMode(null);
    setReason("");
    setActionError(null);
  }

  async function confirmDecision() {
    if (!selected || !mode) return;

    const trimmedReason = reason.trim();

    if (mode === "reject" && (trimmedReason.length < 3 || trimmedReason.length > 500)) {
      setActionError(
        "Rejection reason must be between 3 and 500 characters.",
      );
      return;
    }

    setSaving(true);
    setActionError(null);

    try {
      if (mode === "approve") {
        await approveAdminApplication(selected.id);
        toast.success(`${doctorName(selected)} was approved.`);
      } else {
        await rejectAdminApplication(selected.id, trimmedReason);
        toast.success(`${doctorName(selected)} was rejected.`);
      }

      setMode(null);
      setReason("");
      refreshApplications();
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        mode === "approve"
          ? "Failed to approve doctor application."
          : "Failed to reject doctor application.",
      );
      setActionError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  const selected =
    items.find((application) => application.id === selectedId) ?? null;
  const licenseUrl = selected?.licenseDocument?.match(/^https?:\/\//i)
    ? selected.licenseDocument
    : undefined;
  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = pagination.page || page;

  return (
    <div className="pt-6">
      <h2 className="mb-1 text-xl font-medium text-slate-600">
        Doctor Applications
      </h2>
      <p className="mb-4 text-sm text-slate-500">
        Check each registration and license before you approve.
      </p>

      {loading ? (
        <div className="space-y-4" aria-busy="true" aria-live="polite">
          <p className="text-sm text-slate-500">Loading applications...</p>
          <div className="space-y-2">
            {[0, 1, 2].map((item) => (
              <div
                key={item}
                className="h-14 animate-pulse rounded-md bg-slate-100"
              />
            ))}
          </div>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{loadError}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={refreshApplications}
          >
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No pending doctor applications.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
          <div>
            <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {items.map((application) => (
                <li key={application.id}>
                  <button
                    type="button"
                    onClick={() => openApplication(application.id)}
                    disabled={saving}
                    aria-current={application.id === selectedId}
                    className={`w-full border-l-4 px-4 py-3 text-left transition-colors disabled:opacity-60 ${
                      application.id === selectedId
                        ? "border-teal-600 bg-teal-50"
                        : "border-transparent hover:bg-slate-50"
                    }`}
                  >
                    <span className="block font-medium text-slate-700">
                      {doctorName(application)}
                    </span>
                    <span className="block text-sm text-slate-500">
                      {application.specialty || "No specialty"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            <div className="mt-3 flex items-center justify-between gap-2 text-sm text-slate-500">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page <= 1}
                onClick={() => handlePageChange(page - 1)}
              >
                Previous
              </Button>
              <span>
                Page {currentPage} of {totalPages} ({pagination.total} pending)
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => handlePageChange(page + 1)}
              >
                Next
              </Button>
            </div>
          </div>

          {selected ? (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <h3 className="text-xl font-semibold text-slate-800">
                {doctorName(selected)}
              </h3>
              <p className="break-all text-sm text-slate-500">
                {doctorEmail(selected)}
              </p>

              <div className="mt-5 rounded-md border-2 border-teal-600 p-4">
                <p className="text-sm text-slate-500">Registration number</p>
                <p className="break-all text-2xl font-semibold tabular-nums text-slate-800">
                  {selected.registrationNumber || "Not provided"}
                </p>
                {licenseUrl ? (
                  <a
                    href={licenseUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-block text-sm text-teal-600 underline"
                  >
                    Open license document
                  </a>
                ) : (
                  <p className="mt-2 text-sm text-red-600">
                    No valid license link.
                  </p>
                )}
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">Specialty</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.specialty || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Experience</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.experience} years
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Clinic</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.clinic || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Location</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.location || "Not provided"}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Consultation fee</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.fee} BDT
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Department</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.department?.name || "Not assigned"}
                  </dd>
                </div>
                {selected.bio && (
                  <div className="sm:col-span-2">
                    <dt className="text-slate-400">Bio</dt>
                    <dd className="mt-1 max-w-prose whitespace-pre-line text-slate-700">
                      {selected.bio}
                    </dd>
                  </div>
                )}
              </dl>

              <div className="mt-6 border-t border-slate-200 pt-5">
                {mode === null ? (
                  <div className="flex flex-wrap gap-3">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => startDecision("approve")}
                      className="bg-teal-700 text-white hover:bg-teal-800"
                    >
                      Approve doctor
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => startDecision("reject")}
                      className="text-red-600"
                    >
                      Reject
                    </Button>
                  </div>
                ) : (
                  <div>
                    {mode === "approve" ? (
                      <p className="text-sm text-slate-700">
                        Approve {doctorName(selected)}? Their profile will
                        become visible to patients and they can create
                        appointment slots.
                      </p>
                    ) : (
                      <div className="space-y-1.5">
                        <label
                          htmlFor="rejection-reason"
                          className="block text-sm font-medium text-slate-700"
                        >
                          Reason for rejection (the doctor will see this)
                        </label>
                        <textarea
                          id="rejection-reason"
                          value={reason}
                          onChange={(event) => setReason(event.target.value)}
                          maxLength={500}
                          rows={3}
                          disabled={saving}
                          placeholder="Explain why this application is being rejected..."
                          className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                        />
                        <p className="text-xs text-slate-400">
                          {reason.trim().length}/500 characters (minimum 3)
                        </p>
                      </div>
                    )}

                    <div className="mt-3 flex flex-wrap gap-3">
                      <Button
                        type="button"
                        size="sm"
                        disabled={
                          saving ||
                          (mode === "reject" && reason.trim().length < 3)
                        }
                        onClick={() => void confirmDecision()}
                        className={
                          mode === "approve"
                            ? "bg-teal-700 text-white hover:bg-teal-800"
                            : "bg-red-700 text-white hover:bg-red-800"
                        }
                      >
                        {saving
                          ? "Saving..."
                          : mode === "approve"
                            ? "Confirm approval"
                            : "Confirm rejection"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={saving}
                        onClick={cancelDecision}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}

                {actionError && (
                  <p role="alert" className="mt-3 text-sm text-red-600">
                    {actionError}
                  </p>
                )}
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Select an application to review.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
