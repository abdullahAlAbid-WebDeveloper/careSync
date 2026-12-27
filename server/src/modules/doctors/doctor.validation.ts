import { z } from "zod";
import {
  objectIdSchema,
  optionalQueryInteger,
  optionalQueryNumber,
  parseNumericInput,
  queryInteger,
} from "../../utils/validation.js";

const doctorProfileFields = {
  departmentId: objectIdSchema.optional(),
  specialty: z.string().trim().min(2).max(100),
  clinic: z.string().trim().min(2).max(150),
  location: z.string().trim().min(2).max(150),
  fee: z.preprocess(parseNumericInput, z.number().min(0).max(1_000_000)),
  registrationNumber: z.string().trim().min(2).max(100),
  licenseDocument: z.string().trim().min(1).max(1000),
  experience: z.preprocess(
    parseNumericInput,
    z.number().int().min(0).max(70),
  ),
  bio: z.string().trim().max(2000).optional(),
};

export const createDoctorProfileSchema = z.object({
  ...doctorProfileFields,
  departmentId: objectIdSchema,
});

export const doctorIdParamSchema = z.object({
  doctorId: objectIdSchema,
});

export const updateDoctorProfileSchema = z
  .object(doctorProfileFields)
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

export const listDoctorsQuerySchema = z
  .object({
    department: z.string().trim().min(1).optional(),
    minFee: optionalQueryNumber({ max: 1_000_000 }),
    maxFee: optionalQueryNumber({ max: 1_000_000 }),
    location: z.string().trim().min(1).max(150).optional(),
    search: z.string().trim().min(1).max(150).optional(),
    // Legacy alias kept for older clients; prefer `search`.
    name: z.string().trim().min(1).max(150).optional(),
    sort: z
      .enum([
        "fee_asc",
        "fee_desc",
        "rating_desc",
        "experience_desc",
        "name_asc",
      ])
      .default("rating_desc"),
    page: queryInteger({ defaultValue: 1, min: 1 }),
    // Legacy offset kept for older clients; prefer `page`.
    skip: optionalQueryInteger({ min: 0 }),
    limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
  })
  .superRefine((query, ctx) => {
    if (
      query.minFee !== undefined &&
      query.maxFee !== undefined &&
      query.minFee > query.maxFee
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["minFee"],
        message: "minFee cannot be greater than maxFee",
      });
    }
  });

export type CreateDoctorProfileInput = z.infer<
  typeof createDoctorProfileSchema
>;
export type UpdateDoctorProfileInput = z.infer<
  typeof updateDoctorProfileSchema
>;
export type ListDoctorsQuery = z.infer<typeof listDoctorsQuerySchema>;
