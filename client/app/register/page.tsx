"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import { authClient } from "@/lib/auth-client";
import { registerSchema, type RegisterInput } from "@/lib/validations";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const ROLE_OPTIONS: { value: "patient" | "operator"; label: string }[] = [
  { value: "patient", label: "Patient" },
  { value: "operator", label: "Operator (Doctor or Clinic)" },
];

export default function RegisterPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);

  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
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
        image: values.image || undefined,
        role: values.role,
        callbackURL: "/dashboard",
      } as unknown as Parameters<
        typeof authClient.signUp.email
      >[0];

      const result = await authClient.signUp.email(signUpOptions);

      if (result.error) {
        toast.error(result.error.message || "Registration failed");
        return;
      }

      toast.success("Account created successfully! You are now signed in.");
      router.push("/dashboard");
    } catch {
      toast.error("An unexpected error occurred");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <Card className="w-full max-w-md mx-auto mt-10">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
        <CardDescription>
          Join CareSync to book appointments and manage your health
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name">Full name</Label>
            <Input
              id="name"
              type="text"
              placeholder="Jane Doe"
              {...form.register("name")}
              aria-invalid={!!form.formState.errors.name}
            />
            {form.formState.errors.name && (
              <p className="text-sm text-destructive">
                {form.formState.errors.name.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              placeholder="name@clinic.com"
              {...form.register("email")}
              aria-invalid={!!form.formState.errors.email}
            />
            {form.formState.errors.email && (
              <p className="text-sm text-destructive">
                {form.formState.errors.email.message}
              </p>
            )}
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              placeholder="••••••••"
              {...form.register("password")}
              aria-invalid={!!form.formState.errors.password}
            />
            {form.formState.errors.password && (
              <p className="text-sm text-destructive">
                {form.formState.errors.password.message}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              At least 6 characters, one uppercase and one lowercase letter
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor="role">Register as</Label>
            <div className="grid grid-cols-2 gap-2">
              {ROLE_OPTIONS.map((option) => (
                <Button
                  key={option.value}
                  type="button"
                  variant={
                    form.getValues("role") === option.value
                      ? "default"
                      : "outline"
                  }
                  size="sm"
                  onClick={() => form.setValue("role", option.value)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
            <input
              type="hidden"
              value={form.getValues("role")}
              {...form.register("role")}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="image">Profile image URL (optional)</Label>
            <Input
              id="image"
              type="url"
              placeholder="https://example.com/avatar.jpg"
              {...form.register("image")}
              aria-invalid={!!form.formState.errors.image}
            />
            {form.formState.errors.image && (
              <p className="text-sm text-destructive">
                {form.formState.errors.image.message}
              </p>
            )}
          </div>
          <Button type="submit" className="w-full" disabled={isLoading}>
            {isLoading ? "Creating account..." : "Create account"}
          </Button>
        </form>
      </CardContent>
      <CardFooter className="flex flex-col space-y-4 sm:flex-row sm:justify-between sm:items-center">
        <p className="text-sm text-muted-foreground">
          Already have an account?{" "}
          <a href="/login" className="font-medium underline">
            Sign in
          </a>
        </p>
      </CardFooter>
    </Card>
  );
}