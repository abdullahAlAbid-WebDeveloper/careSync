"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  Phone,
  Stethoscope,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";

import { AuthShell } from "@/components/auth/auth-shell";
import { GoogleSignInButton } from "@/components/auth/google-signin-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createMyDoctorProfile,
  fetchDepartmentsPublic,
  getApiErrorMessage,
  type DepartmentOption,
} from "@/lib/api-client";
import { authClient, signUp } from "@/lib/auth-client";
import { registerSchema, type RegisterInput } from "@/lib/validations";

const ROLE_OPTIONS: {
  value: "patient" | "doctor";
  label: string;
  description: string;
  icon: typeof UserRound;
}[] = [
  {
    value: "patient",
    label: "Patient",
    description: "Book appointments and manage your care.",
    icon: UserRound,
  },
  {
    value: "doctor",
    label: "Doctor or clinic",
    description: "Offer slots and consult with patients.",
    icon: Stethoscope,
  },
];

const REGISTER_BULLETS = [
  {
    title: "Create your free account",
    description:
      "Register as a patient or a doctor/clinic in less than a minute.",
  },
  {
    title: "Verified doctor network",
    description:
      "Every specialist profile is reviewed and approved by our admin team.",
  },
  {
    title: "Secure payments and records",
    description:
      "Your appointments, payment receipts, and prescriptions stay in one place.",
  },
];

const DOCTOR_FIELDS: {
  name:
    | "specialty"
    | "clinic"
    | "location"
    | "fee"
    | "registrationNumber"
    | "licenseDocument"
    | "experience";
  label: string;
  placeholder: string;
  type?: string;
}[] = [
  {
    name: "specialty",
    label: "Specialty",
    placeholder: "e.g. Cardiology",
    type: "text",
  },
  {
    name: "clinic",
    label: "Clinic Name",
    placeholder: "e.g. Downtown Medical Center",
    type: "text",
  },
  {
    name: "location",
    label: "Location",
    placeholder: "e.g. Dhanmondi, Dhaka",
    type: "text",
  },
  {
    name: "fee",
    label: "Consultation Fee (BDT)",
    placeholder: "e.g. 500",
    type: "number",
  },
  {
    name: "registrationNumber",
    label: "Registration Number",
    placeholder: "e.g. MD12345",
    type: "text",
  },
  {
    name: "licenseDocument",
    label: "License Document URL",
    placeholder: "e.g. https://example.com/license.jpg",
    type: "url",
  },
  {
    name: "experience",
    label: "Years of Experience",
    placeholder: "e.g. 5",
    type: "number",
  },
];

export default function RegisterPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<"patient" | "doctor">(
    "patient",
  );
  const [departments, setDepartments] = useState<DepartmentOption[]>([]);
  const [departmentsLoading, setDepartmentsLoading] = useState(false);
  const [departmentsError, setDepartmentsError] = useState<string | null>(
    null,
  );
  const [imageUrl, setImageUrl] = useState<string>("");

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      bio: "",
      password: "",
      confirmPassword: "",
      role: "patient",
      image: "",
      departmentId: "",
      specialty: "",
      clinic: "",
      location: "",
      fee: "",
      registrationNumber: "",
      licenseDocument: "",
      experience: "",
    },
  });

  useEffect(() => {
    if (selectedRole !== "doctor" || departments.length > 0) return;

    let cancelled = false;

    fetchDepartmentsPublic()
      .then((list) => {
        if (cancelled) return;
        setDepartments(list);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        setDepartmentsError(
          getApiErrorMessage(caughtError, "Failed to load departments."),
        );
      })
      .finally(() => {
        if (!cancelled) setDepartmentsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedRole, departments.length]);

  async function uploadImage() {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "image/*";

    input.onchange = async (e: any) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = async () => {
        const base64String = (reader.result as string).split(",")[1];
        setIsLoading(true);

        try {
          const result = await fetch("/api/imgbb/upload", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              image: base64String,
            }),
            credentials: "include",
          }).then((res) => res.json());

          if (result.success) {
            setImageUrl(result.data.imageUrl);
            toast.success("Image uploaded successfully!");
          } else {
            toast.error(result.message || "Upload failed");
          }
        } catch (error: any) {
          console.error("Upload error:", error);
          toast.error(error.message || "Failed to upload image");
        } finally {
          setIsLoading(false);
        }
      };
    };

    input.click();
  }

  async function onSubmit(values: RegisterInput) {
    setIsLoading(true);

    try {
      // Better Auth v1 client types don't declare additionalFields,
      // but they are passed through to the server at runtime.
      const signUpOptions = {
        email: values.email,
        password: values.password,
        name: values.name,
        phone: values.phone?.trim() || undefined,
        bio: values.bio?.trim() || undefined,
        image: imageUrl || undefined,
        role: values.role,
        callbackURL: "/",
      } as unknown as Parameters<typeof authClient.signUp.email>[0];

      const result = await signUp.email(signUpOptions);

      if (result.error) {
        console.error("Signup error:", JSON.stringify(result.error));
        toast.error(
          result.error.message ||
            `Registration failed (${result.error.status} ${result.error.statusText})`,
        );
        return;
      }

      if (values.role === "doctor") {
        try {
          await createMyDoctorProfile({
            departmentId: values.departmentId,
            specialty: values.specialty?.trim() ?? "",
            clinic: values.clinic?.trim() ?? "",
            location: values.location?.trim() ?? "",
            fee: Number(values.fee),
            registrationNumber: values.registrationNumber?.trim() ?? "",
            licenseDocument: values.licenseDocument?.trim() ?? "",
            experience: Number(values.experience),
            bio: values.bio?.trim() || undefined,
          });
          toast.success(
            "Account created. Your doctor profile is pending admin approval.",
          );
        } catch (error) {
          console.error("Failed to create doctor profile:", error);
          toast.warning(
            getApiErrorMessage(
              error,
              "Account created, but your doctor profile could not be saved. Complete it in your dashboard.",
            ),
          );
        }

        router.push("/dashboard/doctor");
      } else {
        toast.success("Account created successfully! You are now signed in.");
        router.push("/");
      }

      router.refresh();
    } catch {
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell
      eyebrow="Join CareSync"
      title="Create your account"
      description="Register as a patient or a doctor/clinic. You can complete your profile after signing in."
      bullets={REGISTER_BULLETS}
    >
      <GoogleSignInButton
        label="Sign up with Google"
        onSuccess={() => toast.success("Google sign-in successful!")}
        onError={(error) => toast.error(error.message || "Google sign-in failed")}
      />

      <div className="my-5 flex items-center gap-3">
        <span className="h-px flex-1 bg-slate-200" />
        <span className="text-xs font-medium text-slate-400">
          or register with email
        </span>
        <span className="h-px flex-1 bg-slate-200" />
      </div>

      <form
        onSubmit={form.handleSubmit(onSubmit)}
        className="space-y-4"
        noValidate
      >
        <div className="space-y-1.5">
          <Label htmlFor="register-name">Full name</Label>
          <Input
            id="register-name"
            type="text"
            autoComplete="name"
            placeholder="e.g. Tanvir Ahmed"
            className="h-11 rounded-xl"
            {...form.register("name")}
            aria-invalid={!!form.formState.errors.name}
          />
          {form.formState.errors.name && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.name.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-email">Email address</Label>
          <div className="relative">
            <Mail
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="register-email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              className="h-11 rounded-xl pl-10"
              {...form.register("email")}
              aria-invalid={!!form.formState.errors.email}
            />
          </div>
          {form.formState.errors.email && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.email.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-phone">
            Phone{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </Label>
          <div className="relative">
            <Phone
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="register-phone"
              type="tel"
              autoComplete="tel"
              placeholder="+8801712345678"
              className="h-11 rounded-xl pl-10"
              maxLength={30}
              {...form.register("phone")}
              aria-invalid={!!form.formState.errors.phone}
            />
          </div>
          {form.formState.errors.phone && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.phone.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-bio">
            Bio{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </Label>
          <textarea
            id="register-bio"
            rows={3}
            maxLength={500}
            placeholder="Tell us a little about yourself..."
            className="flex min-h-20 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            {...form.register("bio")}
            aria-invalid={!!form.formState.errors.bio}
          />
          {form.formState.errors.bio && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.bio.message}
            </p>
          )}
        </div>

        <div className="grid gap-2 sm:grid-cols-2">
          {ROLE_OPTIONS.map((option) => {
            const Icon = option.icon;
            const isSelected = selectedRole === option.value;

            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isSelected}
                onClick={() => {
                  setSelectedRole(option.value);
                  if (option.value === "doctor") {
                    setDepartmentsLoading(true);
                    setDepartmentsError(null);
                  }
                  form.setValue("role", option.value, {
                    shouldValidate: true,
                  });
                }}
                className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                  isSelected
                    ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/20"
                    : "border-slate-200 bg-white hover:border-teal-300"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                    isSelected
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-500"
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block text-sm font-semibold text-slate-900">
                    {option.label}
                  </span>
                  <span className="mt-0.5 block text-xs leading-4 text-slate-500">
                    {option.description}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <input type="hidden" {...form.register("role")} />

        <div className="space-y-1.5">
          <Label>Register as</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = selectedRole === option.value;

              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => {
                    setSelectedRole(option.value);
                    if (option.value === "doctor") {
                      setDepartmentsLoading(true);
                      setDepartmentsError(null);
                    }
                    form.setValue("role", option.value, {
                      shouldValidate: true,
                    });
                  }}
                  className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors ${
                    isSelected
                      ? "border-teal-500 bg-teal-50 ring-2 ring-teal-500/20"
                      : "border-slate-200 bg-white hover:border-teal-300"
                  }`}
                >
                  <span
                    className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                      isSelected
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-slate-900">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-xs leading-4 text-slate-500">
                      {option.description}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <input type="hidden" {...form.register("role")} />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-password">Password</Label>
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Create a password"
              className="h-11 rounded-xl pl-10 pr-11"
              {...form.register("password")}
              aria-invalid={!!form.formState.errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((visible) => !visible)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
          {form.formState.errors.password && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.password.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="register-confirm-password">Confirm password</Label>
          <div className="relative">
            <LockKeyhole
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              id="register-confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Repeat your password"
              className="h-11 rounded-xl pl-10"
              {...form.register("confirmPassword")}
              aria-invalid={!!form.formState.errors.confirmPassword}
            />
          </div>
          {form.formState.errors.confirmPassword && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.confirmPassword.message}
            </p>
          )}
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Use at least 6 characters with one uppercase and one lowercase letter.
        </p>

        {selectedRole === "doctor" && (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="register-departmentId">Department</Label>
              {departmentsLoading ? (
                <p className="text-sm text-slate-500">
                  Loading departments...
                </p>
              ) : departmentsError ? (
                <p className="text-sm text-red-600">{departmentsError}</p>
              ) : departments.length === 0 ? (
                <p className="text-sm text-amber-700">
                  No departments are available yet. Ask an admin to create
                  one, then complete your profile in the dashboard.
                </p>
              ) : (
                <select
                  id="register-departmentId"
                  className="h-11 w-full rounded-xl border border-input bg-background px-3 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  {...form.register("departmentId")}
                  aria-invalid={!!form.formState.errors.departmentId}
                  defaultValue=""
                >
                  <option value="">Select a department</option>
                  {departments.map((department) => (
                    <option key={department.id} value={department.id}>
                      {department.name}
                    </option>
                  ))}
                </select>
              )}
              {form.formState.errors.departmentId && (
                <p className="text-xs font-medium text-red-600">
                  {form.formState.errors.departmentId.message}
                </p>
              )}
            </div>

            {DOCTOR_FIELDS.map((field) => {
              const fieldError = form.formState.errors[field.name];

              return (
                <div key={field.name} className="space-y-1.5">
                  <Label htmlFor={`register-${field.name}`}>
                    {field.label}
                  </Label>
                  <Input
                    id={`register-${field.name}`}
                    type={field.type || "text"}
                    placeholder={field.placeholder}
                    className="h-11 rounded-xl"
                    {...form.register(field.name)}
                    aria-invalid={!!fieldError}
                  />
                  {fieldError?.message && (
                    <p className="text-xs font-medium text-red-600">
                      {fieldError.message}
                    </p>
                  )}
                </div>
              );
            })}
          </>
        )}

        <div className="space-y-1.5">
          <Label htmlFor="register-image">
            Profile Image{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </Label>

          <div className="relative">
            {/* Image preview */}
            {imageUrl && (
              <div className="mt-2">
                <img
                  src={imageUrl}
                  alt="Preview"
                  className="h-16 w-16 rounded-xl object-cover"
                />
                <button
                  type="button"
                  onClick={() => setImageUrl("")}
                  className="absolute -top-1 -right-1 text-xs text-slate-400 hover:text-slate-600"
                  aria-label="Remove image"
                >
                  ✕
                </button>
              </div>
            )}

            {/* Upload button */}
            <button
              type="button"
              onClick={() => uploadImage()}
              className="mt-2 w-full rounded-xl border border-teal-300 bg-teal-50 text-sm font-medium text-teal-600 hover:bg-teal-100 transition-colors flex items-center justify-center gap-2"
            >
              <svg
                className="h-4 w-4"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                <path
                  fill="#4285F4"
                  d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v2.99h3.87c2.26-2.08 3.57-5.15 3.57-8.63z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-2.99c-1.07.72-2.45 1.15-4.06 1.15-3.12 0-5.77-2.11-6.71-4.95H1.29v3.09A11.99 11.99 0 0 0 12 24z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.29 14.3A7.2 7.2 0 0 1 4.91 12c0-.8.14-1.57.38-2.3V6.61H1.29A11.99 11.99 0 0 0 0 12c0 1.94.47 3.77 1.29 5.39l4-3.09z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.76 0 3.34.61 4.59 1.8l3.44-3.44C17.95 1.18 15.24 0 12 0A11.99 11.99 0 0 0 1.29 6.61l4 3.09C6.23 6.86 8.88 4.75 12 4.75z"
                />
              </svg>
              Upload from Device
            </button>
          </div>

          {/* Hidden image input */}
          <Input
            id="register-image"
            type="url"
            autoComplete="url"
            placeholder="https://example.com/avatar.jpg"
            className="hidden"
            {...form.register("image")}
            aria-invalid={!!form.formState.errors.image}
          />
          {form.formState.errors.image && (
            <p className="text-xs font-medium text-red-600">
              {form.formState.errors.image.message}
            </p>
          )}
        </div>

        <Button
          type="submit"
          disabled={isLoading}
          className="h-11 w-full rounded-xl bg-teal-600 text-sm font-semibold text-white shadow-sm hover:bg-teal-700"
        >
          {isLoading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              Creating account...
            </>
          ) : (
            <>
              Create account
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </>
          )}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-teal-700 underline-offset-4 hover:underline"
        >
          Sign in
        </Link>
      </p>
    </AuthShell>
  );
}