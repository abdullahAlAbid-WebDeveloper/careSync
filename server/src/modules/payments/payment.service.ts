import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { PaymentModel, type PaymentDocument } from "./payment.model.js";
import { SlotModel } from "../slots/slot.model.js";
import { AppointmentModel, type AppointmentDocument } from "../appointments/appointment.model.js";
import type { CreatePaymentInput, VerifyPaymentInput } from "./payment.validation.js";

interface InitPaymentReturn {
  paymentId: string;
  status: "pending";
  slotFee: number;
  doctorFeeVerified: boolean;
  paymentUrl: string;
}

/**
 * Initiate payment for a slot booking
 * - Validates that the amount matches the slot's fee
 * - Validates the slot is still open/held
 * - Creates a pending payment record
 * - Returns payment initiation data
 */
export async function initiatePayment(
  patientId: string,
  slotId: string,
  amount: number,
  transactionId?: string
): Promise<InitPaymentReturn> {
  const slot = await SlotModel.findById(slotId);

  if (!slot) {
    throw new AppError("Slot not found", 404);
  }

  if (slot.status !== "open" && slot.status !== "held") {
    throw new AppError("Slot is not available for payment", 409);
  }

  // Server-side fee validation: verify amount matches slot fee
  const feeMatch = Math.abs(slot.fee - amount) < 1; // Allow small floating point difference

  if (!feeMatch) {
    throw new AppError(
      `Fee mismatch: slot fee is BDT ${slot.fee}, but payment amount is BDT ${amount}`,
      400
    );
  }

  // Create pending payment record
  const payment = await PaymentModel.create({
    patientId: new Types.ObjectId(patientId),
    slotId: slot._id as Types.ObjectId,
    doctorId: slot.doctorId,
    amount,
    status: "pending",
    transactionId: transactionId || undefined,
  });

  // Release the slot hold since payment is being processed
  // The slot will be permanently booked after payment verification
  await SlotModel.updateOne(
    { _id: slot._id },
    { $set: { status: "held", holdExpiresAt: new Date(Date.now() + 15 * 60 * 1000) } }
  );

  return {
    paymentId: payment._id.toString(),
    status: "pending",
    slotFee: slot.fee,
    doctorFeeVerified: true,
    paymentUrl: `/api/payments/session/${payment._id}`, // Placeholder for SSLCommerz session
  };
}

/**
 * Verify payment completion
 * - Validates the payment status from SSLCommerz
 * - On success: marks appointment as confirmed, releases slot as booked
 * - On failure: releases slot hold, marks payment as failed
 */
export async function verifyPayment(
  paymentId: string,
  sslczStatus: "success" | "failure" | "cancelled",
  transactionId?: string
): Promise<{
  slotStatus: "booked" | "open";
  paymentStatus: "completed" | "cancelled" | "failed";
}> {
  const payment = await PaymentModel.findById(paymentId);

  if (!payment) {
    throw new AppError("Payment record not found", 404);
  }

  if (payment.status !== "pending") {
    throw new AppError("Payment already processed", 400);
  }

  let slotStatus: "booked" | "open";
  let paymentStatus: "completed" | "cancelled" | "failed";

  if (sslczStatus === "success") {
    // Payment successful - book the slot and create/appointment
    payment.status = "completed";
    payment.transactionId = transactionId || payment.transactionId;

    // Update slot to booked status
    await SlotModel.updateOne(
      { _id: payment.slotId },
      { $set: { status: "booked" }, $unset: { holdExpiresAt: "" } }
    );

    // Create or confirm appointment
    await AppointmentModel.findOneAndUpdate(
      {
        slotId: payment.slotId,
      },
      {
        $setOnInsert: {
          patientId: payment.patientId,
          doctorId: payment.doctorId,
          slotId: payment.slotId,
          status: "confirmed",
        },
      },
      { upsert: true, new: true }
    );

    slotStatus = "booked";
    paymentStatus = "completed";
  } else {
    // Payment failed/cancelled - release the hold
    await SlotModel.updateOne(
      { _id: payment.slotId },
      { $set: { status: "open" }, $unset: { holdExpiresAt: "" } }
    );

    payment.status = sslczStatus === "cancelled" ? "cancelled" : "failed";

    slotStatus = "open";
    paymentStatus = sslczStatus === "cancelled" ? "cancelled" : "failed";
  }

  // Save the updated payment
  await payment.save();

  return {
    slotStatus,
    paymentStatus,
  };
}

/**
 * Get payment status for a slot
 */
export async function getPaymentStatus(paymentId: string): Promise<{
  status: "pending" | "completed" | "cancelled" | "failed";
  amount: number;
  slotFee: number;
  doctorFeeVerified: boolean;
  holdExpiresAt: string | null;
}> {
  const payment = await PaymentModel.findById(paymentId).lean<PaymentDocument | null>();

  if (!payment) {
    throw new AppError("Payment record not found", 404);
  }

  const slot = await SlotModel.findById(payment.slotId).lean<{
    status: string;
    holdExpiresAt: Date | null;
    fee: number;
  } | null>();

  return {
    status: payment.status,
    amount: payment.amount,
    slotFee: slot?.fee ?? 0,
    doctorFeeVerified: true, // Already verified during initiatePayment
    holdExpiresAt: slot?.holdExpiresAt ? slot.holdExpiresAt.toISOString() : null,
  };
}