import { z } from "zod";
import { objectIdSchema } from "../../utils/validation.js";

export const initiatePaymentSchema = z.object({
  slotId: objectIdSchema,
  symptoms: z.string().trim().max(1000).optional(),
});

export const paymentIdParamSchema = z.object({
  paymentId: objectIdSchema,
});

export const sslCallbackBodySchema = z
  .object({
    tran_id: z.string().trim().min(1).max(200),
    val_id: z.string().trim().max(200).optional(),
    status: z.string().trim().max(50).optional(),
    amount: z.union([z.string(), z.number()]).optional(),
    currency: z.string().trim().max(10).optional(),
  })
  .passthrough();

export const patientCancelSchema = z.object({
  appointmentId: objectIdSchema,
});

export type InitiatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type SslCallbackBody = z.infer<typeof sslCallbackBodySchema>;
export type PatientCancelInput = z.infer<typeof patientCancelSchema>;
