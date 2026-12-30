"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  ApiError,
  createMyDoctorProfile,
  fetchDepartments,
  fetchMyDoctorProfile,
  getApiErrorMessage,
  updateMyDoctorProfile,
  type DepartmentOption,
  type DoctorProfile,
  type DoctorProfileInput,
} from "@/lib/api-client";
import { useSession } from "@/lib/auth-client";

interface DoctorFormState {
  departmentId: string;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio: string;
}

const EMPTY_FORM: DoctorFormState = {
  departmentId: "",
  specialty: "",
  clinic: "",
  location: "",
  fee: 0,
  registrationNumber: "",
  licenseDocument: "",
  experience: 0,
  bio: "",
};

function toFormState(profile: DoctorProfile): DoctorFormState {
  return {
    departmentId: profile.departmentId ?? "",
    specialty: profile.specialty ?? "",
    clinic: profile.clinic ?? "",
    location: profile.location ?? "",
    fee: profile.fee ?? 0,
    registrationNumber: profile.registrationNumber ?? "",
    licenseDocument: profile.licenseDocument ?? "",
    experience: profile.experience ?? 0,
    bio: profile.bio ?? "",
  };
}

export default function DoctorDashboard() {
  const router = useRouter();
  const { data: session, isPending } = useSession();
  const user = session?.user;

  const [profile, setProfile] = useState<DoctorProfile | null>(null);
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [form, setForm] = useState<DoctorFormState>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isPending) return;

    if (!user) {
      router.replace("/login");
      return;
    }

    if (user.role !== "doctor") {
      router.replace(
        user.role === "admin" ? "/dashboard/admin" : "/dashboard/patient",
      );
    }
  }, [isPending, user, router]);

  useEffect(() => {
    if (isPending || !user || user.role !== "doctor") return;

    let cancelled = false;

    Promise.all([
      fetchMyDoctorProfile().catch((caughtError: unknown) => {
        if (caughtError instanceof ApiError && caughtError.status === 404) {
          return null;
        }
        throw caughtError;
      }),
      fetchDepartments().catch(() => [] as DepartmentOption[]),
    ])
      .then(([profileData, departmentList]) => {
        if (cancelled) return;
        setDepartments(departmentList);

        if (profileData) {
          setProfile(profileData);
          setForm(toFormState(profileData));
          setEditing(false);
        } else {
          setProfile(null);
          setForm({
            ...EMPTY_FORM,
            departmentId: departmentList[0]?.id ?? "",
          });
          setEditing(true);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load your doctor profile.",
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
  }, [isPending, user, reloadKey]);

  async function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const departmentId = form.departmentId.trim();
    if (!profile && !departmentId) {
      toast.error("Please select a department");
      return;
    }

    setSaving(true);

    try {
      const input: DoctorProfileInput = {
        departmentId: departmentId || undefined,
        specialty: form.specialty.trim(),
        clinic: form.clinic.trim(),
        location: form.location.trim(),
        fee: Number(form.fee),
        registrationNumber: form.registrationNumber.trim(),
        licenseDocument: form.licenseDocument.trim(),
        experience: Number(form.experience),
        bio: form.bio.trim() || undefined,
      };

      const saved = profile
        ? await updateMyDoctorProfile(input)
        : await createMyDoctorProfile(input);

      setProfile(saved);
      setForm(toFormState(saved));
      setEditing(false);
      toast.success(
        profile
          ? "Profile updated successfully"
          : "Profile submitted for verification",
      );
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to save your profile."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (isPending || loading) {
    return (
      <div
        className="space-y-4 pt-6"
        aria-busy="true"
        aria-live="polite"
      >
        <h2 className="text-xl font-medium text-slate-600">
          Doctor Dashboard
        </h2>
        <p className="text-sm text-slate-500">
          Loading your dashboard...
        </p>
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

  if (!user || user.role !== "doctor") {
    return (
      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
        Redirecting to your dashboard...
      </div>
    );
  }

  if (error) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Doctor Dashboard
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
            onClick={() => {
              setLoading(true);
              setError(null);
              setReloadKey((key) => key + 1);
            }}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  const verificationStatus = profile?.verificationStatus ?? null;
  const statusLabel = verificationStatus
    ? verificationStatus.toUpperCase()
    : "NOT SUBMITTED";
  const statusBoxClass =
    verificationStatus === "approved"
      ? "bg-green-100 text-green-800"
      : verificationStatus === "rejected"
        ? "bg-red-100 text-red-800"
        : "bg-teal-100 text-teal-800";

  return (
    <div className="pt-6">
      <h2 className="mb-4 text-xl font-medium text-slate-600">
        Doctor Dashboard
      </h2>
      <p className="mb-6 text-slate-500">
        Welcome, {user.name}.
      </p>

      {/* Patient Queue */}

      {/* Verification Status */}
      <div className={`mb-6 rounded-md p-4 ${statusBoxClass}`}>
        <h3 className="mb-2 font-medium">Verification Status</h3>
        <p className="font-semibold">{statusLabel}</p>
        {profile?.rejectionReason && (
          <p className="text-sm">
            Reason: {profile.rejectionReason}
          </p>
        )}
        {verificationStatus === "rejected" && !editing && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setEditing(true)}
            className="mt-2 text-sm"
          >
            Resubmit Application
          </Button>
        )}
        {profile && (
          <div className="mt-3">
            <Link
              href="/dashboard/doctor/schedule"
              className="inline-flex items-center rounded-md border border-current px-3 py-1.5 text-sm font-medium underline-offset-4 hover:underline"
            >
              {verificationStatus === "approved"
                ? "Manage Schedule & Slots"
                : "View Schedule & Slots"}
            </Link>
          </div>
        )}
      </div>

      {/* Profile Form */}
      {editing ? (
        <div>
          <h3 className="mb-3 text-lg font-medium text-slate-700">
            {profile ? "Edit Doctor Profile" : "Complete Doctor Profile"}
          </h3>
          <form
            onSubmit={handleSaveProfile}
            className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
          >
            <div className="space-y-1.5">
              <Label htmlFor="departmentId">Department</Label>
              <select
                id="departmentId"
                value={form.departmentId}
                onChange={(event) =>
                  setForm({ ...form, departmentId: event.target.value })
                }
                disabled={saving}
                required={!profile}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">Select a department</option>
                {departments.map((department) => (
                  <option key={department.id} value={department.id}>
                    {department.name}
                  </option>
                ))}
              </select>
              {departments.length === 0 && (
                <p className="text-xs text-slate-400">
                  No departments are available yet. Ask an admin to create one.
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="specialty">Specialty</Label>
                <Input
                  id="specialty"
                  value={form.specialty}
                  onChange={(event) =>
                    setForm({ ...form, specialty: event.target.value })
                  }
                  placeholder="e.g. Cardiology"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="clinic">Clinic</Label>
                <Input
                  id="clinic"
                  value={form.clinic}
                  onChange={(event) =>
                    setForm({ ...form, clinic: event.target.value })
                  }
                  placeholder="e.g. CareSync Heart Centre"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="location">Location</Label>
                <Input
                  id="location"
                  value={form.location}
                  onChange={(event) =>
                    setForm({ ...form, location: event.target.value })
                  }
                  placeholder="e.g. Dhanmondi, Dhaka"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="fee">Fee (BDT)</Label>
                <Input
                  id="fee"
                  type="number"
                  min={0}
                  value={form.fee}
                  onChange={(event) =>
                    setForm({ ...form, fee: Number(event.target.value) })
                  }
                  placeholder="e.g. 1200"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="experience">Years of Experience</Label>
                <Input
                  id="experience"
                  type="number"
                  min={0}
                  max={70}
                  value={form.experience}
                  onChange={(event) =>
                    setForm({ ...form, experience: Number(event.target.value) })
                  }
                  placeholder="e.g. 5"
                  required
                  disabled={saving}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="registrationNumber">Registration Number</Label>
                <Input
                  id="registrationNumber"
                  value={form.registrationNumber}
                  onChange={(event) =>
                    setForm({
                      ...form,
                      registrationNumber: event.target.value,
                    })
                  }
                  placeholder="e.g. BMDC-12345"
                  required
                  disabled={saving}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="licenseDocument">License Document URL</Label>
              <Input
                id="licenseDocument"
                value={form.licenseDocument}
                onChange={(event) =>
                  setForm({ ...form, licenseDocument: event.target.value })
                }
                placeholder="e.g. https://docs.caresync.com/licenses/doctor.pdf"
                required
                disabled={saving}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="bio">Bio</Label>
              <textarea
                id="bio"
                value={form.bio}
                onChange={(event) =>
                  setForm({ ...form, bio: event.target.value })
                }
                placeholder="Tell patients about your experience and approach..."
                rows={3}
                maxLength={2000}
                disabled={saving}
                className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={saving}>
                {saving ? "Saving..." : "Save Changes"}
              </Button>
              {profile && (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={saving}
                  onClick={() => {
                    setForm(toFormState(profile));
                    setEditing(false);
                  }}
                >
                  Cancel
                </Button>
              )}
            </div>
          </form>
        </div>
      ) : profile ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h3 className="text-lg font-medium text-slate-700">
              Profile Summary
            </h3>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => {
                setForm(toFormState(profile));
                setEditing(true);
              }}
            >
              Edit Profile
            </Button>
          </div>
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Specialty</dt>
              <dd className="mt-1 text-slate-700">
                {profile.specialty || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Clinic</dt>
              <dd className="mt-1 text-slate-700">
                {profile.clinic || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Location</dt>
              <dd className="mt-1 text-slate-700">
                {profile.location || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Fee</dt>
              <dd className="mt-1 text-slate-700">{profile.fee} BDT</dd>
            </div>
            <div>
              <dt className="text-slate-400">Experience</dt>
              <dd className="mt-1 text-slate-700">
                {profile.experience} years
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Registration Number</dt>
              <dd className="mt-1 text-slate-700">
                {profile.registrationNumber || "Not provided"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-400">License Document</dt>
              <dd className="mt-1 break-all text-slate-700">
                {profile.licenseDocument ? (
                  <a
                    href={profile.licenseDocument}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-teal-600 underline"
                  >
                    {profile.licenseDocument}
                  </a>
                ) : (
                  "Not provided"
                )}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-400">Bio</dt>
              <dd className="mt-1 whitespace-pre-line text-slate-700">
                {profile.bio || "Not provided"}
              </dd>
            </div>
          </dl>
        </div>
      ) : null}
    </div>
  );
}
