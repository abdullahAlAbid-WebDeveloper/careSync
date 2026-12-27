import { z } from "zod";
import { objectIdSchema } from "../../utils/validation.js";

export const initiatePaymentSchema = z.object({
  patientId: objectIdSchema,
  slotId: objectIdSchema,
  amount: z
    .number()
    .positive("Amount must be positive")
    .refine((val) => Number.isFinite(val), "Amount must be a valid number"),
  transactionId: z.string().trim().max(200).optional(),
});

export const verifyPaymentSchema = z.object({
  paymentId: objectIdSchema,
  sslczStatus: z.enum(["success", "failure", "cancelled"]),
  transactionId: z.string().trim().max(200).optional(),
});

export const getPaymentStatusSchema = z.object({
  paymentId: objectIdSchema,
});

export type CreatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type GetPaymentStatusInput = z.infer<typeof getPaymentStatusSchema>;