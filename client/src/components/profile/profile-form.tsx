"use client";

import type { FormEvent } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { UserProfile } from "@/lib/api-client";

interface ProfileFormProps {
  idPrefix: string;
  profile: UserProfile;
  saving: boolean;
  onChange: (profile: UserProfile) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancel: () => void;
}

export default function ProfileForm({
  idPrefix,
  profile,
  saving,
  onChange,
  onSubmit,
  onCancel,
}: ProfileFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="max-w-xl space-y-4 rounded-xl border border-slate-200 bg-white p-4 sm:p-6"
      aria-busy={saving}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-name`}>Full Name</Label>
          <Input
            id={`${idPrefix}-name`}
            value={profile.name}
            onChange={(event) =>
              onChange({ ...profile, name: event.target.value })
            }
            placeholder="e.g. Tanvir Ahmed"
            autoComplete="name"
            required
            disabled={saving}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor={`${idPrefix}-email`}>Email</Label>
          <Input
            id={`${idPrefix}-email`}
            type="email"
            value={profile.email}
            placeholder="you@example.com"
            autoComplete="email"
            readOnly
            disabled
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-phone`}>Phone</Label>
        <Input
          id={`${idPrefix}-phone`}
          type="tel"
          value={profile.phone}
          onChange={(event) =>
            onChange({ ...profile, phone: event.target.value })
          }
          placeholder="+8801712345678"
          autoComplete="tel"
          maxLength={30}
          disabled={saving}
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor={`${idPrefix}-bio`}>Bio</Label>
        <textarea
          id={`${idPrefix}-bio`}
          value={profile.bio}
          onChange={(event) =>
            onChange({ ...profile, bio: event.target.value })
          }
          placeholder="Tell us about yourself..."
          rows={3}
          maxLength={500}
          disabled={saving}
          className="flex min-h-20 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
        />
        <p className="text-xs text-slate-400">
          {profile.bio.length}/500 characters
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        <Button type="submit" size="sm" disabled={saving}>
          {saving ? "Saving..." : "Save Changes"}
        </Button>
        <Button
          type="button"
          size="sm"
          variant="outline"
          onClick={onCancel}
          disabled={saving}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
