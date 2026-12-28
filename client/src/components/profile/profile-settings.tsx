"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import ProfileForm from "@/components/profile/profile-form";
import { Button } from "@/components/ui/button";
import {
  fetchMyProfile,
  getApiErrorMessage,
  updateMyAvatar,
  updateMyProfile,
  type UserProfile,
} from "@/lib/api-client";
import { useSession } from "@/lib/auth-client";
import { useProfileAvatarUpload } from "@/components/profile/profile-avator-upload";

const EMPTY_PROFILE: UserProfile = {
  name: "",
  email: "",
  phone: "",
  bio: "",
};

function getRoleLabel(role: string | undefined): string {
  if (role === "doctor") return "Doctor";
  if (role === "admin") return "Admin";
  return "Patient";
}

function getInitials(name: string): string {
  const parts = name
    .replace(/^dr\.?\s+/i, "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (parts.length === 0) return "U";

  return parts
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function ProfileSettings() {
  const router = useRouter();
  const { data: session, isPending, refetch } = useSession();
  const user = session?.user;
  const userId = user?.id;

  const [profile, setProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [savedProfile, setSavedProfile] = useState<UserProfile>(EMPTY_PROFILE);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleAvatarUpdated(url: string) {
    setProfile((previous) => ({ ...previous, image: url }));
    setSavedProfile((previous) => ({ ...previous, image: url }));
    void updateMyAvatar(url).catch((caughtError: unknown) => {
      toast.error(getApiErrorMessage(caughtError, "Could not save the avatar."));
    });
  }

  const avatarUpload = useProfileAvatarUpload(
    profile.image ?? null,
    handleAvatarUpdated,
  );

  useEffect(() => {
    if (!isPending && !userId) {
      router.replace("/login");
    }
  }, [isPending, userId, router]);

  useEffect(() => {
    if (isPending || !userId) return;

    let cancelled = false;

    fetchMyProfile()
      .then((data) => {
        if (cancelled) return;
        setProfile(data);
        setSavedProfile(data);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load your profile.",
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
  }, [isPending, userId, reloadKey]);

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

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const name = profile.name.trim();
    if (name.length < 2) {
      toast.error("Name must be at least 2 characters");
      return;
    }

    setSaving(true);

    try {
      const updated = await updateMyProfile({
        name,
        phone: profile.phone.trim(),
        bio: profile.bio.trim(),
      });
      setProfile(updated);
      setSavedProfile(updated);
      setEditing(false);
      toast.success("Profile updated successfully");
      void refetch();
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to update your profile."),
      );
    } finally {
      setSaving(false);
    }
  }

  if (isPending || (userId && loading)) {
    return (
      <div className="space-y-4" aria-busy="true" aria-live="polite">
        <h1 className="text-2xl font-semibold text-slate-900">
          Profile Settings
        </h1>
        <p className="text-sm text-slate-500">Loading your profile...</p>
        <div className="space-y-2">
          {[0, 1, 2].map((item) => (
            <div
              key={item}
              className="h-16 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="py-10 text-center text-sm text-slate-500">
        Redirecting to login...
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <h1 className="mb-4 text-2xl font-semibold text-slate-900">
          Profile Settings
        </h1>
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
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Profile Settings
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage your personal details and contact information.
          </p>
        </div>
        {!editing && (
          <Button type="button" variant="outline" onClick={handleStartEdit}>
            Edit Profile
          </Button>
        )}
      </div>

      {editing ? (
        <ProfileForm
          idPrefix="profile-settings"
          profile={profile}
          saving={saving}
          onChange={setProfile}
          onSubmit={handleSave}
          onCancel={handleCancelEdit}
        />
      ) : (
        <section
          aria-label="Profile details"
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
        >
          <div className="mb-6 flex flex-col sm:flex-row items-center gap-4">
            <div className="flex h-16 w-16 flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-teal-100 text-sm font-bold text-teal-700">
              {avatarUpload.imageUrl ? (
                <img
                  src={avatarUpload.imageUrl}
                  alt={`${profile.name || user.name || "User"} avatar`}
                  className="h-full w-full object-cover"
                />
              ) : (
                getInitials(profile.name || user.name || "User")
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-medium text-slate-900">
                {profile.name || user.name || "User"}
              </p>
              <span className="mt-1 inline-block rounded-full bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-700">
                {getRoleLabel(user.role)}
              </span>
            </div>
          </div>

          {/* Avatar Upload Section */}
          <div className="mt-4 flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={avatarUpload.handleFileSelect}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={avatarUpload.isUploading}
              onClick={() => fileInputRef.current?.click()}
            >
              {avatarUpload.isUploading
                ? "Uploading..."
                : avatarUpload.imageUrl
                  ? "Change Avatar"
                  : "Add Avatar"}
            </Button>
          </div>

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-400">Full Name</dt>
              <dd className="mt-1 text-slate-700">
                {profile.name || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Email</dt>
              <dd className="mt-1 break-all text-slate-700">
                {profile.email || user.email || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Phone</dt>
              <dd className="mt-1 text-slate-700">
                {profile.phone || "Not provided"}
              </dd>
            </div>
            <div>
              <dt className="text-slate-400">Role</dt>
              <dd className="mt-1 text-slate-700">{getRoleLabel(user.role)}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-slate-400">Bio</dt>
              <dd className="mt-1 whitespace-pre-line text-slate-700">
                {profile.bio || "No bio yet"}
              </dd>
            </div>
          </dl>
        </section>
      )}
    </div>
  );
}
