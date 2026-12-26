import { z } from "zod";
import { objectIdSchema } from "../../utils/validation.js";

export const medicineSchema = z
  .object({
    name: z.string().trim().min(1, "Medicine name is required").max(120),
    dose: z.string().trim().min(1, "Dose is required").max(120),
    frequency: z.string().trim().min(1, "Frequency is required").max(120),
    duration: z.string().trim().min(1, "Duration is required").max(120),
  })
  .strict();

export const createPrescriptionSchema = z
  .object({
    appointmentId: objectIdSchema,
    diagnosis: z.string().trim().min(1, "Diagnosis is required").max(300),
    medicines: z
      .array(medicineSchema)
      .min(1, "At least one medicine is required")
      .max(20),
    notes: z.string().trim().max(3000).optional(),
  })
  .strict();

export type CreatePrescriptionInput = z.infer<typeof createPrescriptionSchema>;
