import { z } from "zod";

export const roleSchema = z.enum(["patient", "doctor"]);

const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .pipe(z.email("Invalid email address"));

export const registerSchema = z
  .object({
    name: z.string().min(2, "Name must be at least 2 characters").trim(),
    email: emailSchema,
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
    departmentId: z.string().trim().optional(),
    specialty: z.string().trim().max(100).optional(),
    clinic: z.string().trim().max(150).optional(),
    location: z.string().trim().max(150).optional(),
    fee: z.string().trim().optional(),
    registrationNumber: z.string().trim().max(100).optional(),
    licenseDocument: z.string().trim().max(1000).optional(),
    experience: z.string().trim().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: "custom",
        path: ["confirmPassword"],
        message: "Passwords do not match",
      });
    }

    if (data.image && !data.image.startsWith("http")) {
      ctx.addIssue({
        code: "custom",
        path: ["image"],
        message: "Profile image must be a valid URL",
      });
    }

    if (data.role !== "doctor") return;

    if (!data.departmentId) {
      ctx.addIssue({
        code: "custom",
        path: ["departmentId"],
        message: "Please select a department",
      });
    }
    if (!data.specialty || data.specialty.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["specialty"],
        message: "Specialty must be at least 2 characters",
      });
    }
    if (!data.clinic || data.clinic.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["clinic"],
        message: "Clinic name must be at least 2 characters",
      });
    }
    if (!data.location || data.location.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["location"],
        message: "Location must be at least 2 characters",
      });
    }

    const fee = Number(data.fee);
    if (
      data.fee === undefined ||
      data.fee.trim() === "" ||
      Number.isNaN(fee) ||
      fee < 0 ||
      fee > 1_000_000
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["fee"],
        message: "Enter a valid consultation fee",
      });
    }

    if (!data.registrationNumber || data.registrationNumber.length < 2) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationNumber"],
        message: "Registration number is required",
      });
    }

    if (
      !data.licenseDocument ||
      !/^https?:\/\//i.test(data.licenseDocument)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["licenseDocument"],
        message: "Enter a valid license document URL",
      });
    }

    const experience = Number(data.experience);
    if (
      data.experience === undefined ||
      data.experience.trim() === "" ||
      !Number.isInteger(experience) ||
      experience < 0 ||
      experience > 70
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["experience"],
        message: "Experience must be a whole number between 0 and 70",
      });
    }
  });

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
