"use client";

import { useState } from "react";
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
  name: string;
  label: string;
  placeholder: string;
  type?: string;
}[] = [
  {
    name: "department",
    label: "Department",
    placeholder: "e.g. Cardiology",
    type: "text",
  },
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

type DoctorProfileInput = {
  department?: string;
  specialty?: string;
  clinic?: string;
  location?: string;
  fee?: string | number;
  registrationNumber?: string;
  licenseDocument?: string;
  experience?: string | number;
};

export default function RegisterPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [selectedRole, setSelectedRole] = useState<"patient" | "doctor">(
    "patient",
  );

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
    },
  });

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
        image: values.image || undefined,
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

      toast.success("Account created successfully! You are now signed in.");

      // If user registered as doctor, create doctor profile
      if (values.role === "doctor") {
        try {
          const doctorValues = values as RegisterInput & DoctorProfileInput;
          const apiUrl =
            process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";
          await fetch(`${apiUrl}/api/doctors/me`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              department: doctorValues.department || "",
              specialty: doctorValues.specialty || "",
              clinic: doctorValues.clinic || "",
              location: doctorValues.location || "",
              fee: doctorValues.fee || 0,
              registrationNumber: doctorValues.registrationNumber || "",
              licenseDocument: doctorValues.licenseDocument || "",
              experience: doctorValues.experience || 0,
            }),
          });
          toast.info(
            "Doctor profile created. You can complete it in your dashboard.",
          );
        } catch (error) {
          console.error("Failed to create doctor profile:", error);
          toast.warning(
            "Account created, but doctor profile could not be initialized. Complete it in your dashboard.",
          );
        }
      }

      router.push("/");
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
      <GoogleSignInButton label="Sign up with Google" />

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

        <div className="grid gap-4 sm:grid-cols-2">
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
        </div>

        <p className="text-xs leading-5 text-slate-500">
          Use at least 6 characters with one uppercase and one lowercase letter.
        </p>

        <div className="space-y-1.5">
          {selectedRole === "doctor" &&
            DOCTOR_FIELDS.map((field) => {
              const fieldError = (
                form.formState.errors as Record<
                  string,
                  { message?: string } | undefined
                >
              )[field.name];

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
                    {...form.register(field.name as never)}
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

          <Label htmlFor="register-image">
            Profile image URL{" "}
            <span className="font-normal text-slate-400">(optional)</span>
          </Label>
          <Input
            id="register-image"
            type="url"
            autoComplete="url"
            placeholder="https://example.com/avatar.jpg"
            className="h-11 rounded-xl"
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
