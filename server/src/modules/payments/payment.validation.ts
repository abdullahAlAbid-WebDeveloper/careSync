import { z } from "zod";

export const initiatePaymentSchema = z.object({
  patientId: z.string().min(1, "Patient ID is required"),
  slotId: z.string().min(1, "Slot ID is required"),
  amount: z
    .number()
    .positive("Amount must be positive")
    .refine((val) => Number.isFinite(val), "Amount must be a valid number"),
  transactionId: z.string().optional(),
});

export const verifyPaymentSchema = z.object({
  paymentId: z.string().min(1, "Payment ID is required"),
  sslczStatus: z.enum(["success", "failure", "cancelled"]),
  transactionId: z.string().optional(),
});

export const getPaymentStatusSchema = z.object({
  paymentId: z.string().min(1, "Payment ID is required"),
});

export type CreatePaymentInput = z.infer<typeof initiatePaymentSchema>;
export type VerifyPaymentInput = z.infer<typeof verifyPaymentSchema>;
export type GetPaymentStatusInput = z.infer<typeof getPaymentStatusSchema>;