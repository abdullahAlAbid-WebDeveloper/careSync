import { z } from "zod";
import { objectIdSchema, queryInteger } from "../../utils/validation.js";

export const patientListQuerySchema = z.object({
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
});

export const saveDoctorSchema = z
  .object({
    doctorId: objectIdSchema,
  })
  .strict();

export const savedDoctorParamsSchema = z.object({
  doctorId: objectIdSchema,
});

export const patientPaymentParamsSchema = z.object({
  paymentId: objectIdSchema,
});

export const patientClinicalRecordParamsSchema = z.object({
  appointmentId: objectIdSchema,
});

export type SaveDoctorInput = z.infer<typeof saveDoctorSchema>;

export const patientProfileUpdateSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name is too long")
      .optional(),
    phone: z
      .string()
      .trim()
      .max(30, "Phone number is too long")
      .optional(),
    bio: z
      .string()
      .trim()
      .max(500, "Bio must be 500 characters or fewer")
      .optional(),
    image: z
      .string()
      .trim()
      .url("Enter a valid image URL")
      .max(2048, "Image URL is too long")
      .optional(),
  })
  .strict()
  .refine((data) => Object.values(data).some((value) => value !== undefined), {
    message: "At least one profile field is required",
  });

export type PatientProfileUpdateInput = z.infer<
  typeof patientProfileUpdateSchema
>;
