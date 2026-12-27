"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { CalendarDays, Download, Stethoscope } from "lucide-react";
import { toast } from "sonner";

import { cancelAppointment } from "@/actions/patient-actions";
import ProfileForm from "@/components/profile/profile-form";
import { Button } from "@/components/ui/button";
import {
  apiFetch,
  downloadPaymentReceipt,
  getApiErrorMessage,
  updatePatientProfileInput,
  type PatientPayment,
  type UserProfile,
} from "@/lib/api-client";
import { API_ROUTES } from "@/lib/api-routes";
import { useSession } from "@/lib/auth-client";

interface Appointment {
  id: string;
  doctorName: string;
  clinic: string;
  startAt: string;
  endAt: string;
  mode: "online" | "in-person";
  status: "pending" | "confirmed" | "in-progress" | "completed" | "cancelled";
  fee: number;
}

interface SavedDoctor {
  id: string;
  name: string;
  specialty: string;
  clinic: string;
  fee: number;
  rating: number;
}

interface DashboardData {
  appointments: Appointment[];
  payments: PatientPayment[];
  savedDoctors: SavedDoctor[];
  profile: UserProfile;
}

const EMPTY_PROFILE: UserProfile = {
  name: "",
  email: "",
  phone: "",
  bio: "",
};

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

async function fetchDashboardData(): Promise<DashboardData> {
  const [appointmentsData, paymentsData, savedDoctorsData, profile] =
    await Promise.all([
      apiFetch<{ appointments?: Appointment[] }>(
        `${API_ROUTES.patient.base}/appointments`,
      ),
      apiFetch<{ payments?: PatientPayment[] }>(
        `${API_ROUTES.patient.base}/payments`,
      ),
      apiFetch<{ savedDoctors?: SavedDoctor[] }>(
        `${API_ROUTES.patient.base}/saved-doctors`,
      ),
      apiFetch<Partial<UserProfile> | undefined>(
        `${API_ROUTES.patient.base}/profile`,
      ),
    ]);

  return {
    appointments: appointmentsData?.appointments ?? [],
    payments: paymentsData?.payments ?? [],
    savedDoctors: savedDoctorsData?.savedDoctors ?? [],
    profile: {
      name: profile?.name ?? "",
      email: profile?.email ?? "",
      phone: profile?.phone ?? "",
      bio: profile?.bio ?? "",
    },
  };
}

export default function PatientDashboard() {
  const { data: session, refetch } = useSession();
  const user = session?.user;

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [payments, setPayments] = useState<PatientPayment[]>([]);
  const [savedDoctors, setSavedDoctors] = useState<SavedDoctor[]>([]);
  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [savedProfile, setSavedProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Appointment | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [downloadingReceiptId, setDownloadingReceiptId] = useState<
    string | null
  >(null);

  useEffect(() => {
    let cancelled = false;

    fetchDashboardData()
      .then((data) => {
        if (cancelled) return;
        setAppointments(data.appointments);
        setPayments(data.payments);
        setSavedDoctors(data.savedDoctors);
        setProfile(data.profile);
        setSavedProfile(data.profile);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load dashboard data.",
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

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  function handleStartEdit() {
    setProfile(savedProfile);
    setEditing(true);
  }

  function handleCancelEdit() {
    setProfile(savedProfile);
    setEditing(false);
  }

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = profile.name.trim();
    if (name.length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }

    setSaving(true);

    try {
      const updated = await updatePatientProfileInput({
        name,
        phone: profile.phone.trim(),
        bio: profile.bio.trim(),
      });
      const normalizedProfile: UserProfile = {
        name: updated.name ?? name,
        email: updated.email ?? savedProfile.email,
        phone: updated.phone ?? profile.phone.trim(),
        bio: updated.bio ?? profile.bio.trim(),
      };
      setProfile(normalizedProfile);
      setSavedProfile(normalizedProfile);
      setEditing(false);
      toast.success("Profile updated successfully");
      void refetch();
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to update profile."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCancelPending() {
    if (!cancelTarget) return;

    setCancelling(true);
    const ok = await cancelAppointment(cancelTarget.id);
    setCancelling(false);

    if (ok) {
      const cancelledId = cancelTarget.id;
      setCancelTarget(null);
      setAppointments((current) =>
        current.map((appointment) =>
          appointment.id === cancelledId
            ? { ...appointment, status: "cancelled" }
            : appointment,
        ),
      );
    }
  }

  async function handleDownloadReceipt(paymentId: string) {
    setDownloadingReceiptId(paymentId);
    try {
      await downloadPaymentReceipt(paymentId);
      toast.success("Receipt downloaded.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to download the receipt."),
      );
    } finally {
      setDownloadingReceiptId(null);
    }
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
      <p className="mb-6 text-slate-500">
        Welcome, {savedProfile.name || user?.name || "Patient"}.
      </p>

      {/* Appointments Section */}
      <section className="mb-6" aria-labelledby="appointments-heading">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3
            id="appointments-heading"
            className="text-sm font-medium text-slate-500"
          >
            Appointments
          </h3>
          <div className="flex items-center gap-3">
            <Link
              href="/#doctors"
              className="text-xs font-medium text-teal-600 hover:text-teal-700 hover:underline"
            >
              Book appointment
            </Link>
            <Link
              href="/dashboard/patient/appointments"
              className="text-xs font-medium text-teal-600 hover:text-teal-700 hover:underline"
            >
              View all
            </Link>
          </div>
        </div>
        <div className="space-y-2">
          {appointments.map((appointment) => (
            <div
              key={appointment.id}
              className={`rounded-md border p-3 ${
                appointment.status === "confirmed" ||
                appointment.status === "completed"
                  ? "border-teal-200 bg-teal-50"
                  : appointment.status === "cancelled"
                    ? "border-red-200 bg-red-50"
                    : "border-orange-200 bg-orange-50"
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
                {appointment.status} · {formatDate(appointment.startAt)}
              </p>
              {appointment.status === "pending" && (
                <button
                  type="button"
                  onClick={() => setCancelTarget(appointment)}
                  className="mt-2 text-xs font-medium text-red-600 underline hover:text-red-700"
                >
                  Cancel pending
                </button>
              )}
            </div>
          ))}
          {appointments.length === 0 && (
            <p className="text-sm text-slate-400">
              No appointments yet.{" "}
              <Link
                href="/#doctors"
                className="text-teal-600 underline hover:text-teal-700"
              >
                Find a doctor
              </Link>{" "}
              to book your first visit.
            </p>
          )}
        </div>
      </section>

      {/* Payment History Section */}
      <section className="mb-6" aria-labelledby="payments-heading">
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3
            id="payments-heading"
            className="text-sm font-medium text-slate-500"
          >
            Payment History
          </h3>
          <Link
            href="/dashboard/patient/payment-history"
            className="text-xs font-medium text-teal-600 hover:text-teal-700 hover:underline"
          >
            View all
          </Link>
        </div>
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
              <p className="mt-1 text-xs capitalize text-slate-500">
                {payment.status} · {formatDate(payment.paidAt ?? payment.createdAt)} ·{" "}
                {payment.transactionId}
              </p>
              {payment.status === "paid" && (
                <button
                  type="button"
                  disabled={downloadingReceiptId === payment.id}
                  onClick={() => void handleDownloadReceipt(payment.id)}
                  className="mt-1 inline-flex items-center gap-1 text-sm text-teal-600 underline disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  {downloadingReceiptId === payment.id
                    ? "Preparing receipt..."
                    : "Download Receipt"}
                </button>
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
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3
            id="saved-doctors-heading"
            className="text-sm font-medium text-slate-500"
          >
            Saved Doctors
          </h3>
          <Link
            href="/dashboard/patient/saved-doctors"
            className="text-xs font-medium text-teal-700 hover:underline"
          >
            View all
          </Link>
        </div>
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
                <span className="shrink-0 text-xs text-teal-600">
                  ★ {doctor.rating}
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
        <div className="mb-2 flex items-center justify-between gap-3">
          <h3
            id="profile-heading"
            className="text-sm font-medium text-slate-500"
          >
            Profile
          </h3>
          {!editing && (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={handleStartEdit}
            >
              Edit Profile
            </Button>
          )}
        </div>

        {editing ? (
          <ProfileForm
            idPrefix="patient-profile"
            profile={profile}
            saving={saving}
            onChange={setProfile}
            onSubmit={handleSaveProfile}
            onCancel={handleCancelEdit}
          />
        ) : (
          <dl className="grid gap-3 rounded-md border border-slate-200 bg-white p-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Name</dt>
              <dd className="mt-1 font-medium text-slate-700">
                {savedProfile.name || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Email</dt>
              <dd className="mt-1 break-all text-slate-600">
                {savedProfile.email || user?.email || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Phone</dt>
              <dd className="mt-1 text-slate-600">
                {savedProfile.phone || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Role</dt>
              <dd className="mt-1 text-slate-600">
                {user?.role ?? "patient"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-400">Bio</dt>
              <dd className="mt-1 whitespace-pre-line text-slate-600">
                {savedProfile.bio || "No bio yet"}
              </dd>
            </div>
          </dl>
        )}
      </section>

      {cancelTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dashboard-cancel-appointment-title"
        >
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => {
              if (!cancelling) setCancelTarget(null);
            }}
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          />
          <div className="relative z-10 w-full max-w-md rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <h3
              id="dashboard-cancel-appointment-title"
              className="text-lg font-semibold text-slate-900"
            >
              Cancel pending appointment
            </h3>
            <p className="mt-2 text-sm text-slate-600">
              Cancel your unpaid appointment with{" "}
              <span className="font-medium text-slate-800">
                {cancelTarget.doctorName}
              </span>{" "}
              on {formatDate(cancelTarget.startAt)}? The slot will be released
              for other patients.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setCancelTarget(null)}
                disabled={cancelling}
              >
                Keep appointment
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => void handleCancelPending()}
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
