import ProfileSettings from "@/components/profile/profile-settings";

export const metadata = {
  title: "Profile Settings — CareSync",
  description: "Manage your CareSync profile details and contact information.",
};

export default function ProfilePage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 lg:px-8">
      <ProfileSettings />
    </div>
  );
}
