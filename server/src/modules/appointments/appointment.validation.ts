import { z } from "zod";
import { objectIdSchema, queryInteger } from "../../utils/validation.js";
import { APPOINTMENT_STATUSES } from "./appointment.model.js";

export const createAppointmentSchema = z
  .object({
    slotId: objectIdSchema,
    symptoms: z.string().trim().max(1000).optional(),
  })
  .strict();

export const listMyAppointmentsQuerySchema = z.object({
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 20, min: 1, max: 50 }),
});

export const adminAppointmentsQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  status: z.enum(APPOINTMENT_STATUSES).optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
});

export const adminTransactionsQuerySchema = z.object({
  search: z.string().trim().max(150).optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
});

export const updateDoctorQueueEntrySchema = z
  .object({
    status: z.enum(["in-progress", "completed"]).optional(),
    attendance: z.enum(["present", "absent"]).optional(),
    prescription: z.string().trim().max(3000).optional(),
    consultationNotes: z.string().trim().max(3000).optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.status !== undefined ||
      data.attendance !== undefined ||
      data.prescription !== undefined ||
      data.consultationNotes !== undefined,
    { message: "At least one field is required" },
  );

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateDoctorQueueEntryInput = z.infer<
  typeof updateDoctorQueueEntrySchema
>;
export type ListMyAppointmentsQuery = z.infer<
  typeof listMyAppointmentsQuerySchema
>;
export type AdminAppointmentsQuery = z.infer<
  typeof adminAppointmentsQuerySchema
>;
export type AdminTransactionsQuery = z.infer<
  typeof adminTransactionsQuerySchema
>;
