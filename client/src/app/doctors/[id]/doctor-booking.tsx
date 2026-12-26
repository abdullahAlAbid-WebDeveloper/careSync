"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  BadgeCheck,
  Building2,
  CalendarDays,
  CircleAlert,
  Clock,
  Heart,
  MapPin,
  Star,
  Stethoscope,
  Video,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  ApiError,
  bookAppointment,
  fetchPublicDoctor,
  fetchPublicDoctorSlots,
  getApiErrorMessage,
  isDoctorSaved,
  saveDoctor,
  unsaveDoctor,
  type Appointment,
  type PublicDoctor,
  type Slot,
} from "@/lib/api-client";
import { useSession } from "@/lib/auth-client";

function formatFee(fee: number): string {
  return `BDT ${fee.toLocaleString("en-US")}`;
}

function getInitials(name: string): string {
  const cleanName = name.replace(/^dr\.?\s+/i, "");
  const parts = cleanName.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) return "DR";

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

const ACTIVE_APPOINTMENT_CONFLICT_MESSAGE =
  "You already have an active appointment with this doctor";

export default function DoctorBooking({ doctorId }: { doctorId: string }) {
  const { data: session, isPending } = useSession();
  const user = session?.user;
  const isPatient = user?.role === "patient";

  const [doctor, setDoctor] = useState<PublicDoctor | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [isSaved, setIsSaved] = useState(false);
  const [savedStatusLoading, setSavedStatusLoading] = useState(true);
  const [savedStatusError, setSavedStatusError] = useState<string | null>(null);
  const [savingSaved, setSavingSaved] = useState(false);

  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [symptoms, setSymptoms] = useState("");
  const [booking, setBooking] = useState(false);
  const [bookedAppointment, setBookedAppointment] =
    useState<Appointment | null>(null);
  const [bookingError, setBookingError] = useState<{
    message: string;
    alreadyBooked: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchPublicDoctor(doctorId), fetchPublicDoctorSlots(doctorId)])
      .then(([doctorData, slotList]) => {
        if (cancelled) return;
        setDoctor(doctorData);
        setSlots(slotList);
        setError(null);
        setNotFound(false);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        if (caughtError instanceof ApiError && caughtError.status === 404) {
          setNotFound(true);
          return;
        }
        setError(
          getApiErrorMessage(
            caughtError,
            "Failed to load this doctor's profile and slots.",
          ),
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [doctorId, reloadKey]);

  const doctorLoaded = doctor !== null;

  useEffect(() => {
    let cancelled = false;

    if (!isPatient || !doctorLoaded) {
      return () => {
        cancelled = true;
      };
    }

    isDoctorSaved(doctorId)
      .then((saved) => {
        if (!cancelled) {
          setIsSaved(saved);
          setSavedStatusError(null);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        setSavedStatusError(
          getApiErrorMessage(
            caughtError,
            "Could not check whether this doctor is saved.",
          ),
        );
      })
      .finally(() => {
        if (!cancelled) setSavedStatusLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [doctorId, doctorLoaded, isPatient]);

  function handleRetry() {
    setLoading(true);
    setError(null);
    setNotFound(false);
    setReloadKey((key) => key + 1);
  }

  async function handleToggleSaved() {
    if (!doctor) return;

    setSavingSaved(true);
    setSavedStatusError(null);

    try {
      if (isSaved) {
        await unsaveDoctor(doctor.id);
        setIsSaved(false);
        toast.success("Doctor removed from saved list.");
      } else {
        await saveDoctor(doctor.id);
        setIsSaved(true);
        toast.success("Doctor saved.");
      }
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to update saved doctors."),
      );
    } finally {
      setSavingSaved(false);
    }
  }

  async function handleBook(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!selectedSlotId) {
      toast.error("Please select a slot first.");
      return;
    }

    setBooking(true);
    setBookingError(null);

    try {
      const appointment = await bookAppointment(
        selectedSlotId,
        symptoms.trim() || undefined,
      );
      setBookedAppointment(appointment);
      setSlots((current) =>
        current.filter((slot) => slot.id !== selectedSlotId),
      );
      setSelectedSlotId(null);
      setSymptoms("");
      toast.success("Appointment booked successfully.");
    } catch (caughtError: unknown) {
      const message = getApiErrorMessage(
        caughtError,
        "Failed to book this slot.",
      );
      const alreadyBooked =
        caughtError instanceof ApiError &&
        caughtError.status === 409 &&
        caughtError.message === ACTIVE_APPOINTMENT_CONFLICT_MESSAGE;

      setBookingError({ message, alreadyBooked });
      toast.error(message);

      if (caughtError instanceof ApiError && caughtError.status === 409) {
        if (!alreadyBooked) {
          setSlots((current) =>
            current.filter((slot) => slot.id !== selectedSlotId),
          );
        }
        setSelectedSlotId(null);
      }
    } finally {
      setBooking(false);
    }
  }

  if (loading) {
    return (
      <div
        className="mx-auto max-w-4xl px-4 py-12 sm:px-6"
        aria-busy="true"
        aria-live="polite"
      >
        <div className="h-4 w-28 animate-pulse rounded bg-slate-200" />
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-6">
          <div className="flex items-center gap-4">
            <div className="h-16 w-16 animate-pulse rounded-2xl bg-slate-200" />
            <div className="space-y-2">
              <div className="h-6 w-48 animate-pulse rounded bg-slate-200" />
              <div className="h-4 w-32 animate-pulse rounded bg-slate-200" />
            </div>
          </div>
          <div className="mt-6 space-y-2">
            <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-slate-100" />
          </div>
        </div>
        <span className="sr-only">Loading doctor profile...</span>
      </div>
    );
  }

  if (notFound) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 text-center sm:px-6">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
          <Stethoscope className="h-5 w-5" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-bold text-slate-900">
          Doctor not found
        </h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          This doctor may be unavailable or no longer accepting appointments.
        </p>
        <Link
          href="/#doctors"
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Browse doctors
        </Link>
      </div>
    );
  }

  if (error || !doctor) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <div
          role="alert"
          className="rounded-2xl border border-red-200 bg-red-50 p-8 text-center"
        >
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-red-600">
            <CircleAlert className="h-5 w-5" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-lg font-semibold text-red-900">
            Could not load this doctor
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-red-700">
            {error ?? "The doctor profile could not be loaded."}
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-5"
            onClick={handleRetry}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const selectedSlot = slots.find((slot) => slot.id === selectedSlotId) ?? null;

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <Link
        href="/#doctors"
        className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 hover:underline"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to doctors
      </Link>

      <section className="mt-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-teal-50 text-lg font-bold text-teal-700">
              {getInitials(doctor.name)}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-slate-900">
                  {doctor.name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              </div>
              <p className="mt-1 text-sm font-medium text-teal-700">
                {doctor.specialty}
                {doctor.department ? ` · ${doctor.department.name}` : ""}
              </p>
              <div className="mt-3 grid gap-1.5 text-sm text-slate-600 sm:grid-cols-2">
                <p className="flex items-center gap-2">
                  <Building2 className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {doctor.clinic}
                </p>
                <p className="flex items-center gap-2">
                  <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {doctor.location}
                </p>
                <p className="flex items-center gap-2">
                  <Star
                    className="h-4 w-4 fill-amber-400 text-amber-400"
                    aria-hidden="true"
                  />
                  {doctor.rating > 0 ? doctor.rating.toFixed(1) : "New doctor"}
                </p>
                <p className="flex items-center gap-2">
                  <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  {doctor.experience} years experience
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-3 sm:items-end">
            {isPatient ? (
              <div className="flex flex-col items-stretch gap-1 sm:items-end">
                <Button
                  type="button"
                  size="sm"
                  variant={isSaved ? "default" : "outline"}
                  onClick={() => void handleToggleSaved()}
                  disabled={savedStatusLoading || savingSaved}
                  aria-pressed={isSaved}
                >
                  <Heart
                    className={`mr-2 h-4 w-4 ${
                      isSaved ? "fill-current" : ""
                    }`}
                    aria-hidden="true"
                  />
                  {savedStatusLoading
                    ? "Checking..."
                    : savingSaved
                      ? "Saving..."
                      : isSaved
                        ? "Saved"
                        : "Save doctor"}
                </Button>
                {savedStatusError && (
                  <p
                    role="alert"
                    className="max-w-56 text-xs text-red-600 sm:text-right"
                  >
                    {savedStatusError}
                  </p>
                )}
              </div>
            ) : null}
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:text-right">
              <p className="text-xs text-slate-500">Consultation fee</p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatFee(doctor.fee)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Pay at the clinic or online
              </p>
            </div>
          </div>
        </div>

        {doctor.bio && (
          <div className="mt-5 border-t border-slate-100 pt-5">
            <h2 className="text-sm font-semibold text-slate-700">About</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-600">
              {doctor.bio}
            </p>
          </div>
        )}
      </section>

      <section className="mt-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              Available slots
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              All times are shown in Dhaka time (Asia/Dhaka).
            </p>
          </div>
          <CalendarDays className="h-5 w-5 text-teal-600" aria-hidden="true" />
        </div>

        {bookingError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
          >
            <p className="font-semibold">Could not book this slot</p>
            <p className="mt-1">{bookingError.message}</p>
            {bookingError.alreadyBooked && (
              <Link
                href="/dashboard/patient/appointments"
                className="mt-2 inline-block font-semibold underline"
              >
                View my appointments
              </Link>
            )}
          </div>
        )}

        {bookedAppointment && (
          <div
            role="status"
            className="mt-5 rounded-xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-800"
          >
            <p className="font-semibold">Appointment confirmed</p>
            <p className="mt-1">
              {bookedAppointment.startAtDhaka} with{" "}
              {bookedAppointment.doctorName} at {bookedAppointment.clinic}.
            </p>
            <Link
              href="/dashboard/patient/appointments"
              className="mt-2 inline-block font-semibold underline"
            >
              View my appointments
            </Link>
          </div>
        )}

        {slots.length === 0 ? (
          <div className="mt-5 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            No open slots are available right now. Please check back later.
          </div>
        ) : (
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {slots.map((slot) => {
              const isSelected = slot.id === selectedSlotId;

              return (
                <div
                  key={slot.id}
                  className={`rounded-xl border p-4 transition-colors ${
                    isSelected
                      ? "border-teal-500 bg-teal-50"
                      : "border-slate-200 bg-white"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-slate-800">
                        {slot.startAtDhaka}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        Ends {slot.endAtDhaka}
                      </p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-600">
                      {slot.mode === "online" ? (
                        <Video className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      {slot.mode === "online" ? "Online" : "In-person"}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-semibold text-slate-700">
                      {formatFee(slot.fee)}
                    </span>
                    {isPatient ? (
                      <Button
                        type="button"
                        size="sm"
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => {
                          setBookingError(null);
                          setSelectedSlotId(isSelected ? null : slot.id);
                        }}
                        disabled={booking || bookingError?.alreadyBooked}
                      >
                        {isSelected ? "Selected" : "Select slot"}
                      </Button>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {isPending ? (
          <p className="mt-5 text-sm text-slate-500">
            Checking your account...
          </p>
        ) : !user ? (
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <p>Sign in with a patient account to book a slot.</p>
            <Link
              href="/login"
              className="rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
            >
              Sign in
            </Link>
          </div>
        ) : !isPatient ? (
          <p className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Only patient accounts can book appointments.
          </p>
        ) : selectedSlot ? (
          <form
            onSubmit={handleBook}
            className="mt-6 space-y-4 rounded-xl border border-teal-200 bg-teal-50/50 p-4"
          >
            <div>
              <h3 className="text-sm font-semibold text-slate-800">
                Confirm booking
              </h3>
              <p className="mt-1 text-sm text-slate-600">
                {selectedSlot.startAtDhaka} – {selectedSlot.endAtDhaka} ·{" "}
                {selectedSlot.mode === "online" ? "Online" : "In-person"} ·{" "}
                {formatFee(selectedSlot.fee)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="booking-symptoms">
                Symptoms or notes (optional)
              </Label>
              <textarea
                id="booking-symptoms"
                rows={3}
                maxLength={1000}
                value={symptoms}
                onChange={(event) => setSymptoms(event.target.value)}
                disabled={booking}
                placeholder="Briefly describe your symptoms or reason for the visit"
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" size="sm" disabled={booking}>
                {booking ? "Booking..." : "Confirm appointment"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={booking}
                onClick={() => setSelectedSlotId(null)}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}
      </section>
    </div>
  );
}
