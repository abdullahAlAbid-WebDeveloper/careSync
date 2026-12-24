import { z } from "zod";

export const roleSchema = z.enum(["patient", "doctor"]);

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").trim(),
    email: z.string().email("Invalid email address").trim().toLowerCase(),
    phone: z
      .string()
      .trim()
      .max(30, "Phone number must be 30 characters or fewer")
      .optional(),
    bio: z
      .string()
      .trim()
      .max(500, "Bio must be 500 characters or fewer")
      .optional(),
    password: z
      .string()
      .min(6, "Password must be at least 6 characters")
      .regex(/[a-z]/, "Password must contain at least one lowercase letter")
      .regex(/[A-Z]/, "Password must contain at least one uppercase letter"),
    confirmPassword: z.string().min(1, "Please confirm your password"),
    role: roleSchema,
    image: z.string().url("Invalid image URL").optional().or(z.literal("")),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match",
    path: ["confirmPassword"],
  })
  .refine((data) => !data.image || data.image.startsWith("http"), {
    message: "Profile image must be a valid URL",
    path: ["image"],
  });

export const loginSchema = z.object({
  email: z.string().email("Invalid email address").trim().toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
