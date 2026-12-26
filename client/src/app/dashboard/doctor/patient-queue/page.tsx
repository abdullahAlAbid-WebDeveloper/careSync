"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  fetchDoctorQueue,
  getApiErrorMessage,
  updateDoctorQueueEntry,
  type AppointmentStatus,
  type AttendanceStatus,
  type DoctorQueueEntry,
} from "@/lib/api-client";

function formatLabel(value: string): string {
  return value.replace(/(^|-)([a-z])/g, (_, separator: string, letter: string) => {
    return separator + letter.toUpperCase();
  });
}

function statusClass(status: AppointmentStatus): string {
  switch (status) {
    case "in-progress":
      return "bg-teal-100 text-teal-800";
    case "confirmed":
      return "bg-blue-100 text-blue-800";
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "completed":
      return "bg-green-100 text-green-800";
    default:
      return "bg-red-100 text-red-800";
  }
}

function attendanceClass(attendance: AttendanceStatus): string {
  if (attendance === "present") return "bg-green-100 text-green-800";
  if (attendance === "absent") return "bg-red-100 text-red-800";
  return "bg-slate-100 text-slate-700";
}

export default function PatientQueuePage() {
  const [entries, setEntries] = useState<DoctorQueueEntry[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyAction, setBusyAction] = useState<
    "status" | "attendance" | "notes" | null
  >(null);
  const [prescription, setPrescription] = useState("");
  const [consultationNotes, setConsultationNotes] = useState("");

  useEffect(() => {
    let cancelled = false;

    fetchDoctorQueue()
      .then((queue) => {
        if (cancelled) return;
        const next = queue[0] ?? null;
        setEntries(queue);
        setSelectedId(next?.id ?? null);
        setPrescription(next?.prescription ?? "");
        setConsultationNotes(next?.consultationNotes ?? "");
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load the patient queue.",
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
  }, [reloadKey]);

  const selected = entries.find((entry) => entry.id === selectedId) ?? null;

  function refreshQueue() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function selectEntry(entry: DoctorQueueEntry) {
    setSelectedId(entry.id);
    setPrescription(entry.prescription ?? "");
    setConsultationNotes(entry.consultationNotes ?? "");
  }

  function mergeUpdate(
    appointmentId: string,
    updated: Partial<DoctorQueueEntry>,
  ) {
    setEntries((current) =>
      current.map((entry) =>
        entry.id === appointmentId ? { ...entry, ...updated } : entry,
      ),
    );
  }

  async function handleStatus(
    appointmentId: string,
    status: "in-progress" | "completed",
  ) {
    setBusyAction("status");
    try {
      const updated = await updateDoctorQueueEntry(appointmentId, { status });
      mergeUpdate(appointmentId, updated);
      toast.success(
        status === "in-progress"
          ? "Consultation started."
          : "Consultation completed.",
      );
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to update consultation status."),
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleAttendance(
    appointmentId: string,
    attendance: "present" | "absent",
  ) {
    setBusyAction("attendance");
    try {
      const updated = await updateDoctorQueueEntry(appointmentId, {
        attendance,
      });
      mergeUpdate(appointmentId, updated);
      toast.success(`Attendance marked ${attendance}.`);
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to update attendance."),
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveNotes(appointmentId: string) {
    setBusyAction("notes");
    try {
      const updated = await updateDoctorQueueEntry(appointmentId, {
        prescription: prescription.trim(),
        consultationNotes: consultationNotes.trim(),
      });
      mergeUpdate(appointmentId, updated);
      setPrescription(updated.prescription ?? "");
      setConsultationNotes(updated.consultationNotes ?? "");
      toast.success("Prescription and notes saved.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to save notes."),
      );
    } finally {
      setBusyAction(null);
    }
  }

  function downloadNotes(entry: DoctorQueueEntry) {
    const safeName = entry.patientName
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase();
    const lines = [
      "CareSync Consultation Notes",
      "============================",
      `Patient: ${entry.patientName}`,
      `Email: ${entry.patientEmail || "Not provided"}`,
      `Phone: ${entry.patientPhone || "Not provided"}`,
      `Schedule: ${entry.startAtDhaka} - ${entry.endAtDhaka}`,
      `Doctor: ${entry.doctorName}`,
      `Clinic: ${entry.clinic}`,
      `Mode: ${entry.mode}`,
      `Status: ${formatLabel(entry.status)}`,
      `Attendance: ${formatLabel(entry.attendance)}`,
      "",
      "Symptoms / reason for visit:",
      entry.symptoms || "Not provided",
      "",
      "Prescription:",
      entry.prescription || "No prescription recorded",
      "",
      "Consultation Notes:",
      entry.consultationNotes || "No consultation notes recorded",
    ];

    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `consultation-notes-${safeName || "patient"}-${
      entry.startAt.slice(0, 10)
    }.txt`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">Patient Queue</h2>
        <p className="text-sm text-slate-500">Loading today&apos;s queue...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-14 animate-pulse rounded-md bg-slate-100"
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
          Patient Queue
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
            onClick={refreshQueue}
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
        <h2 className="text-xl font-medium text-slate-600">Patient Queue</h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={refreshQueue}
        >
          Refresh
        </Button>
      </div>
      <p className="mb-4 text-sm text-slate-500">
        Today&apos;s appointments in Asia/Dhaka timezone.
      </p>

      {entries.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No patients in today&apos;s queue.
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[20rem_1fr]">
          <ul className="divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
            {entries.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => selectEntry(entry)}
                  disabled={busyAction !== null}
                  aria-current={entry.id === selectedId}
                  className={`w-full border-l-4 px-4 py-3 text-left transition-colors disabled:opacity-60 ${
                    entry.id === selectedId
                      ? "border-teal-600 bg-teal-50"
                      : "border-transparent hover:bg-slate-50"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-medium text-slate-700">
                      {entry.patientName}
                    </span>
                    <span
                      className={`inline-flex shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${statusClass(
                        entry.status,
                      )}`}
                    >
                      {formatLabel(entry.status)}
                    </span>
                  </span>
                  <span className="mt-1 block text-xs text-slate-500">
                    {entry.startAtDhaka} · {entry.mode}
                  </span>
                  {entry.symptoms && (
                    <span className="mt-1 block truncate text-xs text-slate-400">
                      {entry.symptoms}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>

          {selected ? (
            <section className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="text-xl font-semibold text-slate-800">
                    {selected.patientName}
                  </h3>
                  <p className="text-sm text-slate-500">
                    {selected.patientEmail || "No email"}
                  </p>
                  {selected.patientPhone && (
                    <p className="text-sm text-slate-500">
                      {selected.patientPhone}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${statusClass(
                      selected.status,
                    )}`}
                  >
                    {formatLabel(selected.status)}
                  </span>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${attendanceClass(
                      selected.attendance,
                    )}`}
                  >
                    Attendance: {formatLabel(selected.attendance)}
                  </span>
                </div>
              </div>

              <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-slate-400">Schedule</dt>
                  <dd className="mt-1 text-slate-700">
                    {selected.startAtDhaka} to {selected.endAtDhaka}
                  </dd>
                </div>
                <div>
                  <dt className="text-slate-400">Mode</dt>
                  <dd className="mt-1 text-slate-700">{selected.mode}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Clinic</dt>
                  <dd className="mt-1 text-slate-700">{selected.clinic}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Fee</dt>
                  <dd className="mt-1 text-slate-700">{selected.fee} BDT</dd>
                </div>
              </dl>

              <div className="mt-5 rounded-md border border-slate-200 p-4">
                <h4 className="text-sm font-medium text-slate-700">
                  Symptoms / reason for visit
                </h4>
                <p className="mt-1 whitespace-pre-line text-sm text-slate-600">
                  {selected.symptoms || "No symptoms provided."}
                </p>
              </div>

              <div className="mt-5">
                <h4 className="text-sm font-medium text-slate-700">
                  Previous visits
                </h4>
                {selected.history.length === 0 ? (
                  <p className="mt-1 text-sm text-slate-400">
                    No previous visits with this doctor.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {selected.history.map((visit) => (
                      <li
                        key={visit.id}
                        className="rounded-md border border-slate-100 bg-slate-50 px-3 py-2 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-medium text-slate-700">
                            {visit.startAtDhaka}
                          </span>
                          <span
                            className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusClass(
                              visit.status,
                            )}`}
                          >
                            {formatLabel(visit.status)}
                          </span>
                        </div>
                        {visit.symptoms && (
                          <p className="mt-1 text-slate-600">
                            Symptoms: {visit.symptoms}
                          </p>
                        )}
                        {visit.prescription && (
                          <p className="mt-1 whitespace-pre-line text-slate-600">
                            Prescription: {visit.prescription}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {selected.status !== "cancelled" && (
                <div className="mt-6 border-t border-slate-200 pt-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={
                        busyAction !== null ||
                        selected.attendance === "present"
                      }
                      onClick={() =>
                        void handleAttendance(selected.id, "present")
                      }
                    >
                      Mark present
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      disabled={
                        busyAction !== null || selected.attendance === "absent"
                      }
                      onClick={() =>
                        void handleAttendance(selected.id, "absent")
                      }
                    >
                      Mark absent
                    </Button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {(selected.status === "pending" ||
                      selected.status === "confirmed") && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void handleStatus(selected.id, "in-progress")
                        }
                        className="bg-teal-700 text-white hover:bg-teal-800"
                      >
                        {busyAction === "status"
                          ? "Starting..."
                          : "Start Consultation"}
                      </Button>
                    )}
                    {selected.status === "in-progress" && (
                      <Button
                        type="button"
                        size="sm"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void handleStatus(selected.id, "completed")
                        }
                        className="bg-green-700 text-white hover:bg-green-800"
                      >
                        {busyAction === "status"
                          ? "Completing..."
                          : "Complete Consultation"}
                      </Button>
                    )}
                    {selected.status === "completed" && (
                      <p className="text-sm text-green-700">
                        Consultation completed.
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="mt-6 border-t border-slate-200 pt-5">
                <h4 className="text-sm font-medium text-slate-700">
                  Prescription &amp; consultation notes
                </h4>
                <div className="mt-3 space-y-3">
                  <div>
                    <label
                      htmlFor="queue-prescription"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Digital prescription
                    </label>
                    <textarea
                      id="queue-prescription"
                      value={prescription}
                      onChange={(event) => setPrescription(event.target.value)}
                      rows={4}
                      maxLength={3000}
                      disabled={busyAction !== null}
                      placeholder="Medicine names, dosage and instructions..."
                      className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="queue-consultation-notes"
                      className="mb-1 block text-sm font-medium text-slate-700"
                    >
                      Consultation notes
                    </label>
                    <textarea
                      id="queue-consultation-notes"
                      value={consultationNotes}
                      onChange={(event) =>
                        setConsultationNotes(event.target.value)
                      }
                      rows={4}
                      maxLength={3000}
                      disabled={busyAction !== null}
                      placeholder="Findings, advice and follow-up plan..."
                      className="flex min-h-24 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    />
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    disabled={busyAction !== null}
                    onClick={() => void handleSaveNotes(selected.id)}
                  >
                    {busyAction === "notes" ? "Saving..." : "Save Notes"}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyAction !== null}
                    onClick={() => downloadNotes(selected)}
                  >
                    Download Notes
                  </Button>
                </div>
              </div>
            </section>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              Select a patient from the queue.
            </div>
          )}
        </div>
      )}
    </div>
  );
}
