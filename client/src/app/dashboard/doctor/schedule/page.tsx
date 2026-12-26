"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ApiError,
  createSlot,
  deleteSlot,
  fetchMyDoctorProfile,
  fetchMySlots,
  getApiErrorMessage,
  type DoctorProfile,
  type Slot,
  type SlotMode,
} from "@/lib/api-client";

function toDhakaIso(date: string, time: string): string {
  return `${date}T${time}:00+06:00`;
}

export default function DoctorSchedulePage() {
  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [mode, setMode] = useState<SlotMode>("online");
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchMyDoctorProfile(), fetchMySlots()])
      .then(([profileData, slotList]) => {
        if (cancelled) return;
        setProfile(profileData);
        setSlots(slotList);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        setError(
          caughtError instanceof ApiError && caughtError.status === 404
            ? "Complete your doctor profile from the dashboard before managing slots."
            : getApiErrorMessage(
                caughtError,
                "Failed to load your schedule.",
              ),
        );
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

  async function handleCreateSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!date || !startTime || !endTime) {
      toast.error("Please choose a date, start time, and end time.");
      return;
    }

    const startAt = toDhakaIso(date, startTime);
    const endAt = toDhakaIso(date, endTime);

    if (
      Number.isNaN(Date.parse(startAt)) ||
      Number.isNaN(Date.parse(endAt)) ||
      Date.parse(endAt) <= Date.parse(startAt)
    ) {
      toast.error("End time must be after start time.");
      return;
    }

    setSaving(true);

    try {
      const created = await createSlot({ startAt, endAt, mode });
      setSlots((current) =>
        [...current, created].sort((a, b) =>
          a.startAt.localeCompare(b.startAt),
        ),
      );
      setStartTime("");
      setEndTime("");
      toast.success("Slot created successfully.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to create slot."),
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteSlot(slotId: string) {
    setDeletingId(slotId);

    try {
      await deleteSlot(slotId);
      setSlots((current) => current.filter((slot) => slot.id !== slotId));
      setConfirmDeleteId(null);
      toast.success("Slot deleted.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to delete slot."),
      );
    } finally {
      setDeletingId(null);
    }
  }

  if (loading) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">
          Schedule &amp; Slots
        </h2>
        <p className="text-sm text-slate-500">Loading your schedule...</p>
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
          Schedule &amp; Slots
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

  if (!profile) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Schedule &amp; Slots
        </h2>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Complete your doctor profile first.{" "}
          <Link
            href="/dashboard/doctor"
            className="font-medium text-teal-600 underline"
          >
            Go to dashboard
          </Link>
        </div>
      </div>
    );
  }

  const isApproved = profile.verificationStatus === "approved";

  return (
    <div className="pt-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-medium text-slate-600">
          Schedule &amp; Slots
        </h2>
        <Link
          href="/dashboard/doctor"
          className="text-sm font-medium text-teal-600 underline-offset-4 hover:underline"
        >
          Back to dashboard
        </Link>
      </div>

      {!isApproved && (
        <div
          role="status"
          className={`mb-6 rounded-xl border p-4 text-sm ${
            profile.verificationStatus === "rejected"
              ? "border-red-200 bg-red-50 text-red-700"
              : "border-amber-200 bg-amber-50 text-amber-800"
          }`}
        >
          <p className="font-semibold">
            Your profile is {profile.verificationStatus}.
          </p>
          <p className="mt-1">
            You can create and manage slots only after an admin approves your
            application.
          </p>
          {profile.verificationStatus === "rejected" &&
            profile.rejectionReason && (
              <p className="mt-1">Reason: {profile.rejectionReason}</p>
            )}
          {profile.verificationStatus === "rejected" && (
            <Link
              href="/dashboard/doctor"
              className="mt-3 inline-block font-medium text-red-700 underline"
            >
              Resubmit your application
            </Link>
          )}
        </div>
      )}

      {isApproved && (
        <>
          <form
            onSubmit={handleCreateSlot}
            className="mb-6 space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
          >
            <h3 className="text-lg font-medium text-slate-700">
              Create a new slot
            </h3>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="space-y-1.5">
                <Label htmlFor="slot-date">Date</Label>
                <Input
                  id="slot-date"
                  type="date"
                  value={date}
                  onChange={(event) => setDate(event.target.value)}
                  disabled={saving}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-start">Start time (Dhaka)</Label>
                <Input
                  id="slot-start"
                  type="time"
                  value={startTime}
                  onChange={(event) => setStartTime(event.target.value)}
                  disabled={saving}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-end">End time (Dhaka)</Label>
                <Input
                  id="slot-end"
                  type="time"
                  value={endTime}
                  onChange={(event) => setEndTime(event.target.value)}
                  disabled={saving}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="slot-mode">Mode</Label>
                <select
                  id="slot-mode"
                  value={mode}
                  onChange={(event) =>
                    setMode(event.target.value as SlotMode)
                  }
                  disabled={saving}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <option value="online">Online</option>
                  <option value="in-person">In-person</option>
                </select>
              </div>
            </div>

            <Button type="submit" size="sm" disabled={saving}>
              {saving ? "Creating..." : "Create Slot"}
            </Button>
          </form>

          <section aria-labelledby="my-slots-heading">
            <h3
              id="my-slots-heading"
              className="mb-2 text-sm font-medium text-slate-500"
            >
              Your slots
            </h3>

            {slots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
                No slots yet. Create your first slot above.
              </div>
            ) : (
              <div className="space-y-2">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div>
                      <p className="font-medium text-slate-700">
                        {slot.startAtDhaka} – {slot.endAtDhaka}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {slot.mode} · {slot.fee} BDT · {slot.status}
                      </p>
                    </div>

                    {slot.status === "open" ? (
                      confirmDeleteId === slot.id ? (
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={deletingId === slot.id}
                            onClick={() => void handleDeleteSlot(slot.id)}
                          >
                            {deletingId === slot.id
                              ? "Deleting..."
                              : "Confirm delete"}
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            disabled={deletingId === slot.id}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setConfirmDeleteId(slot.id)}
                        >
                          Delete
                        </Button>
                      )
                    ) : (
                      <span className="text-xs text-slate-500">
                        {slot.status === "booked"
                          ? "Booked by a patient"
                          : "Held"}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
