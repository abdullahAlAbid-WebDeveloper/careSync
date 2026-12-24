"use client";

import { useEffect, useState } from "react";
import { CalendarDays, Stethoscope } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { useSession } from "@/lib/auth-client";
import { API_ROUTES } from "@/lib/api-routes";

interface Appointment {
  id: string;
  doctorName: string;
  clinic: string;
  startAt: string;
  endAt: string;
  mode: "online" | "in-person";
  status: "open" | "held" | "booked";
  fee: number;
}

interface PaymentReceipt {
  id: string;
  appointmentId: string;
  amount: number;
  status: "paid" | "pending";
  createdAt: string;
  receiptUrl: string;
}

interface SavedDoctor {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
  fee: number;
  rating: number;
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
}

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

async function fetchAccessToken(): Promise<string> {
  const response = await fetch("/api/auth/token", { cache: "no-store" });
  const body = (await response
    .json()
    .catch(() => null)) as { token?: string } | null;

  if (!response.ok || !body?.token) {
    throw new Error(
      "Your session could not be verified. Please sign in again.",
    );
  }

  return body.token;
}

async function readEnvelope<T>(
  response: Response,
): Promise<ApiEnvelope<T>> {
  const body = (await response
    .json()
    .catch(() => null)) as Partial<ApiEnvelope<T>> | null;

  if (!response.ok) {
    return {
      success: false,
      message: body?.message ?? `Request failed (${response.status})`,
    };
  }

  if (!body || typeof body.success !== "boolean") {
    return {
      success: false,
      message: "Received an invalid response from the CareSync API.",
    };
  }

  return {
    success: body.success,
    data: body.data,
    message: body.message,
  };
}

interface DashboardData {
  appointments: Appointment[];
  payments: PaymentReceipt[];
  savedDoctors: SavedDoctor[];
}

async function fetchDashboardData(): Promise<DashboardData> {
  const token = await fetchAccessToken();
  const headers = { Authorization: `Bearer ${token}` };

  const [appointmentsRes, paymentsRes, savedRes] = await Promise.all([
    fetch(`${API_URL}${API_ROUTES.patient.base}/appointments`, { headers }),
    fetch(`${API_URL}${API_ROUTES.patient.base}/payments`, { headers }),
    fetch(`${API_URL}${API_ROUTES.patient.base}/saved-doctors`, { headers }),
  ]);

  const [appointmentsBody, paymentsBody, savedBody] = await Promise.all([
    readEnvelope<{ appointments: Appointment[] }>(appointmentsRes),
    readEnvelope<{ payments: PaymentReceipt[] }>(paymentsRes),
    readEnvelope<{ savedDoctors: SavedDoctor[] }>(savedRes),
  ]);

  if (
    !appointmentsBody.success ||
    !paymentsBody.success ||
    !savedBody.success
  ) {
    throw new Error(
      appointmentsBody.message ||
        paymentsBody.message ||
        savedBody.message ||
        "Failed to load dashboard data",
    );
  }

  return {
    appointments: appointmentsBody.data?.appointments ?? [],
    payments: paymentsBody.data?.payments ?? [],
    savedDoctors: savedBody.data?.savedDoctors ?? [],
  };
}

function getErrorMessage(caughtError: unknown): string {
  if (caughtError instanceof TypeError) {
    return "We could not reach the CareSync API. Make sure the server is running and try again.";
  }
  if (caughtError instanceof Error) {
    return caughtError.message;
  }
  return "Failed to load dashboard data";
}

export default function PatientDashboard() {
  const { data: session } = useSession();
  const user = session?.user;

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PaymentReceipt[]>([]);
  const [savedDoctors, setSavedDoctors] = useState<SavedDoctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchDashboardData()
      .then((data) => {
        if (cancelled) return;
        setAppointments(data.appointments);
        setPayments(data.payments);
        setSavedDoctors(data.savedDoctors);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getErrorMessage(caughtError);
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

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">
          Patient Dashboard
        </h2>
        <p className="text-sm text-slate-500">Loading your dashboard...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-16 animate-pulse rounded-md bg-slate-100"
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
          Patient Dashboard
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
      <h2 className="mb-4 text-xl font-medium text-slate-600">
        Patient Dashboard
      </h2>
      <p className="mb-6 text-slate-500">Welcome, {user?.name ?? "Patient"}.</p>

      {/* Appointments Section */}
      <section className="mb-6" aria-labelledby="appointments-heading">
        <h3
          id="appointments-heading"
          className="mb-2 text-sm font-medium text-slate-500"
        >
          Appointments
        </h3>
        <div className="space-y-2">
          {appointments.map((appointment) => (
            <div
              key={appointment.id}
              className={`rounded-md border p-3 ${
                appointment.status === "open"
                  ? "border-teal-200 bg-teal-50"
                  : appointment.status === "held"
                    ? "border-orange-200 bg-orange-50"
                    : "border-slate-200 bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-700">
                  {appointment.doctorName} at {appointment.clinic}
                </span>
                <span className="shrink-0 text-sm text-slate-500">
                  {appointment.mode} · {appointment.fee} BDT
                </span>
              </div>
              <p className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {appointment.status} ·{" "}
                {new Date(appointment.startAt).toLocaleDateString()}
              </p>

              {appointment.status === "open" && (
                <div className="mt-2 flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    disabled
                    title="Online cancellation is not available yet"
                    className="text-slate-400"
                  >
                    Cancel
                  </Button>
                  <span className="text-xs text-slate-400">
                    Online cancellation isn&apos;t available yet.
                  </span>
                </div>
              )}
            </div>
          ))}
          {appointments.length === 0 && (
            <p className="text-sm text-slate-400">No appointments found.</p>
          )}
        </div>
      </section>

      {/* Payment History Section */}
      <section className="mb-6" aria-labelledby="payments-heading">
        <h3
          id="payments-heading"
          className="mb-2 text-sm font-medium text-slate-500"
        >
          Payment History
        </h3>
        <div className="space-y-2">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className={`rounded-md border border-slate-200 p-3 ${
                payment.status === "paid" ? "bg-slate-50" : "bg-orange-50"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span className="font-medium text-slate-700">
                  Payment for appointment {payment.appointmentId}
                </span>
                <span className="shrink-0 text-sm font-bold text-teal-600">
                  {payment.amount} BDT
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-500">
                {payment.status} ·{" "}
                {new Date(payment.createdAt).toLocaleDateString()}
              </p>
              {payment.status === "paid" && (
                <a
                  href={payment.receiptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-1 inline-block text-sm text-teal-600 underline"
                >
                  View Receipt
                </a>
              )}
            </div>
          ))}
          {payments.length === 0 && (
            <p className="text-sm text-slate-400">
              No payment records found.
            </p>
          )}
        </div>
      </section>

      {/* Saved Doctors Section */}
      <section className="mb-6" aria-labelledby="saved-doctors-heading">
        <h3
          id="saved-doctors-heading"
          className="mb-2 text-sm font-medium text-slate-500"
        >
          Saved Doctors
        </h3>
        <div className="space-y-2">
          {savedDoctors.map((doctor) => (
            <div
              key={doctor.id}
              className="rounded-md border border-teal-200 bg-teal-50 p-3"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-md bg-teal-100">
                  <Stethoscope
                    className="h-4 w-4 text-teal-600"
                    aria-hidden="true"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-700">
                    {doctor.name}
                  </p>
                  <p className="text-xs text-slate-500">
                    {doctor.specialty} · {doctor.clinic} · {doctor.fee} BDT
                  </p>
                </div>
                <span className="shrink-0 text-xs text-teal-500">
                  ⭐ {doctor.rating}
                </span>
              </div>
            </div>
          ))}
          {savedDoctors.length === 0 && (
            <p className="text-sm text-slate-400">No saved doctors.</p>
          )}
        </div>
      </section>

      {/* Profile Section */}
      <section aria-labelledby="profile-heading">
        <h3
          id="profile-heading"
          className="mb-2 text-sm font-medium text-slate-500"
        >
          Profile
        </h3>
        <p className="mb-1 text-slate-500">Email: {user?.email ?? "—"}</p>
        <p className="text-slate-500">Role: {user?.role ?? "patient"}</p>
      </section>
    </div>
  );
}
