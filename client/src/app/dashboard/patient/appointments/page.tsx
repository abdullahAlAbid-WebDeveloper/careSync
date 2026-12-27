"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Stethoscope } from "lucide-react";

import { cancelAppointment } from "@/actions/patient-actions";
import { Button } from "@/components/ui/button";
import {
  fetchMyAppointments,
  getApiErrorMessage,
  type Appointment,
} from "@/lib/api-client";

const STATUS_STYLES: Record<Appointment["status"], string> = {
  pending: "border-amber-200 bg-amber-50",
  confirmed: "border-teal-200 bg-teal-50",
  "in-progress": "border-sky-200 bg-sky-50",
  completed: "border-slate-200 bg-slate-50",
  cancelled: "border-red-200 bg-red-50",
};

export default function PatientAppointmentsPage() {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    let cancelled = false;

    fetchMyAppointments()
      .then((data) => {
        if (cancelled) return;
        setAppointments(data.appointments);
        setError(null);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load your appointments.",
        );
        setError(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function closeCancelDialog() {
    if (cancelling) return;
    setCancelTarget(null);
  }

  async function handleConfirmCancel() {
    if (!cancelTarget) return;

    setCancelling(true);
    const ok = await cancelAppointment(cancelTarget.id);
    setCancelling(false);

    if (ok) {
      setCancelTarget(null);
      setAppointments((current) =>
        current.map((appointment) =>
          appointment.id === cancelTarget.id
            ? { ...appointment, status: "cancelled" }
            : appointment,
        ),
      );
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">My Appointments</h2>
        <p className="text-sm text-slate-500">Loading your appointments...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-20 animate-pulse rounded-md bg-slate-100"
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
          My Appointments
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
            onClick={handleRetry}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-slate-600">My Appointments</h2>
        <Link
          href="/#doctors"
          className="rounded-md bg-teal-600 px-3 py-2 text-sm font-medium text-white hover:bg-teal-700"
        >
          Book an appointment
        </Link>
      </div>

      {appointments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <CalendarDays className="h-5 w-5" aria-hidden="true" />
          </span>
          <h3 className="mt-3 text-lg font-semibold text-slate-900">
            No appointments yet
          </h3>
          <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
            Find a verified specialist and choose an open slot to book your
            first appointment.
          </p>
          <Link
            href="/#doctors"
            className="mt-4 inline-flex items-center rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-700"
          >
            Find a doctor
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map((appointment) => (
            <article
              key={appointment.id}
              className={`rounded-xl border p-4 ${
                STATUS_STYLES[appointment.status] ?? "border-slate-200 bg-white"
              }`}
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-teal-600">
                    <Stethoscope className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-slate-800">
                      {appointment.doctorName}
                    </h3>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {appointment.clinic}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
                      <CalendarDays
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {appointment.startAtDhaka} – {appointment.endAtDhaka}
                    </p>
                    {appointment.symptoms && (
                      <p className="mt-2 text-xs text-slate-600">
                        Notes: {appointment.symptoms}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-col sm:items-end">
                  <span className="inline-flex rounded-full border border-current/20 bg-white px-2.5 py-1 text-xs font-medium capitalize text-slate-700">
                    {appointment.status}
                  </span>
                  <span className="text-sm font-semibold text-slate-700">
                    {appointment.fee} BDT ·{" "}
                    {appointment.mode === "online" ? "Online" : "In-person"}
                  </span>
                  {appointment.status === "pending" && (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      className="text-red-600"
                      onClick={() => setCancelTarget(appointment)}
                    >
                      Cancel pending
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-patient-appointment-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={closeCancelDialog}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="cancel-patient-appointment-title"
              className="text-lg font-semibold text-slate-900"
            >
              Cancel pending appointment
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Cancel your unpaid appointment with{" "}
              <span className="font-medium text-slate-800">
                {cancelTarget.doctorName}
              </span>{" "}
              on {cancelTarget.startAtDhaka}? The slot will be released for
              other patients.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={closeCancelDialog}
                disabled={cancelling}
              >
                Keep appointment
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleConfirmCancel()}
                disabled={cancelling}
              >
                {cancelling ? "Cancelling..." : "Cancel appointment"}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
