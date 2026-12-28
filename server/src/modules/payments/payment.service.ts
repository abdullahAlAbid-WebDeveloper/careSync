import { randomBytes } from "node:crypto";
import { Types } from "mongoose";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import {
  PAYMENT_HOLD_MS,
  releaseExpiredHolds,
  releaseHeldSlot,
} from "../appointments/appointment.lifecycle.js";
import {
  AppointmentModel,
  type AppointmentDocument,
} from "../appointments/appointment.model.js";
import { serializeAppointment, type AppointmentDto } from "../appointments/appointment.service.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { SlotModel, type SlotDocument } from "../slots/slot.model.js";
import { UserModel } from "../users/user.model.js";
import {
  PaymentModel,
  type PaymentDocument,
  type PaymentStatus,
} from "./payment.model.js";
import {
  createSslSession,
  validateSslTransaction,
} from "./sslcommerz.js";

type AppointmentRecord = AppointmentDocument & { _id: Types.ObjectId };
type PaymentRecord = PaymentDocument & { _id: Types.ObjectId };
type SlotRecord = SlotDocument & { _id: Types.ObjectId };
type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

export type PaymentApiStatus =
  | "pending"
  | "paid"
  | "failed"
  | "cancelled"
  | "refunded";

export interface PaymentDto {
  id: string;
  appointmentId: string;
  slotId: string;
  patientId: string;
  doctorId: string;
  amount: number;
  currency: string;
  status: PaymentApiStatus;
  transactionId: string;
  paymentUrl: string | null;
  createdAt: string;
  paidAt: string | null;
}

export type BookingPaymentResult = AppointmentDto & {
  appointment: AppointmentDto;
  payment: PaymentDto;
  paymentUrl: string;
};

export type PaymentCallbackKind = "success" | "fail" | "cancel" | "ipn";

export interface PaymentCallbackOutcome {
  kind: "paid" | "failed" | "cancelled" | "ignored" | "not-found";
  paymentId: string | null;
  appointmentId: string | null;
  redirectUrl: string;
}

const ACTIVE_APPOINTMENT_CONFLICT_MESSAGE =
  "You already have an active appointment with this doctor";

const VERIFIED_SSL_STATUSES = new Set(["VALID", "VALIDATED"]);

function toApiPaymentStatus(status: PaymentStatus): PaymentApiStatus {
  switch (status) {
    case "Paid":
      return "paid";
    case "Unpaid":
      return "pending";
    case "Failed":
      return "failed";
    case "Cancelled":
      return "cancelled";
    case "Refunded":
      return "refunded";
  }
}

function serializePayment(
  payment: PaymentRecord,
  paymentUrl: string | null = null,
): PaymentDto {
  return {
    id: payment._id.toString(),
    appointmentId: payment.appointmentId.toString(),
    slotId: payment.slotId.toString(),
    patientId: payment.patientId.toString(),
    doctorId: payment.doctorId.toString(),
    amount: payment.amount,
    currency: payment.currency,
    status: toApiPaymentStatus(payment.status),
    transactionId: payment.transactionId,
    paymentUrl,
    createdAt: payment.createdAt?.toISOString() ?? new Date().toISOString(),
    paidAt: payment.paidAt ? payment.paidAt.toISOString() : null,
  };
}

function generateTransactionId(): string {
  return `CS-${Date.now()}-${randomBytes(4).toString("hex").toUpperCase()}`;
}

function isDuplicateKeyError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: unknown }).code === 11000
  );
}

function duplicateKeyFields(error: unknown): Record<string, unknown> {
  if (typeof error !== "object" || error === null) return {};
  const candidate = error as {
    keyPattern?: Record<string, unknown>;
    keyValue?: Record<string, unknown>;
  };
  return candidate.keyPattern ?? candidate.keyValue ?? {};
}

function firstBodyString(
  body: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = body[key];
  if (typeof value === "string") return value.trim() || undefined;
  if (Array.isArray(value)) {
    const first = value.find((item) => typeof item === "string");
    if (typeof first === "string") return first.trim() || undefined;
  }
  if (typeof value === "number") return String(value);
  return undefined;
}

function parseAmount(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

function clientUrl(path: string, params: Record<string, string | null>): string {
  const base = env.CLIENT_URL.replace(/\/$/, "");
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value) query.set(key, value);
  }
  const queryString = query.toString();
  return `${base}${path}${queryString ? `?${queryString}` : ""}`;
}

function outcome(
  kind: PaymentCallbackOutcome["kind"],
  payment: PaymentRecord | null,
  redirectPath: string,
  extra: Record<string, string | null> = {},
): PaymentCallbackOutcome {
  return {
    kind,
    paymentId: payment?._id.toString() ?? null,
    appointmentId: payment?.appointmentId.toString() ?? null,
    redirectUrl: clientUrl(redirectPath, {
      paymentId: payment?._id.toString() ?? null,
      appointmentId: payment?.appointmentId.toString() ?? null,
      ...extra,
    }),
  };
}

export async function cancelUnpaidPayment(
  payment: PaymentRecord,
  status: "Failed" | "Cancelled",
): Promise<void> {
  if (payment.status !== "Unpaid") return;

  // Claim the payment state first so a concurrent success callback cannot
  // also confirm this appointment.
  const claimed = await PaymentModel.findOneAndUpdate(
    { _id: payment._id, status: "Unpaid" },
    { $set: { status } },
    { returnDocument: "after" },
  );

  if (!claimed) return;

  await AppointmentModel.updateOne(
    { _id: payment.appointmentId, status: "pending" },
    { $set: { status: "cancelled" } },
  );
  await releaseHeldSlot(payment.slotId);
}

async function rollbackPaidPayment(
  paymentId: Types.ObjectId,
  nextStatus: "Unpaid" | "Failed",
): Promise<void> {
  await PaymentModel.updateOne(
    { _id: paymentId, status: "Paid" },
    {
      $set: {
        status: nextStatus,
        valId: null,
        paidAt: null,
      },
    },
  );
}

async function processVerifiedSuccess(
  payment: PaymentRecord,
  valId: string,
  body: Record<string, unknown>,
): Promise<PaymentCallbackOutcome> {
  if (payment.status === "Paid") {
    return outcome("paid", payment, "/payment/success");
  }

  if (payment.status !== "Unpaid") {
    return outcome("failed", payment, "/payment/fail", {
      reason: "payment-not-active",
    });
  }

  let validation;
  try {
    validation = await validateSslTransaction(valId);
  } catch (error) {
    console.error("SSLCommerz validation error:", error);
    return outcome("failed", payment, "/payment/fail", {
      reason: "validation-unavailable",
    });
  }

  const validationStatus = validation.status?.toUpperCase() ?? "";
  const validationAmount = parseAmount(validation.amount);
  const returnedTranId =
    validation.tran_id ?? firstBodyString(body, "tran_id");
  const returnedCurrency = (
    validation.currency ??
    firstBodyString(body, "currency") ??
    ""
  ).toUpperCase();

  if (
    !VERIFIED_SSL_STATUSES.has(validationStatus) ||
    returnedTranId !== payment.transactionId ||
    validationAmount === null ||
    Math.abs(validationAmount - payment.amount) > 0.01 ||
    returnedCurrency !== payment.currency.toUpperCase()
  ) {
    console.error("SSLCommerz validation mismatch for payment", payment._id);
    return outcome("failed", payment, "/payment/fail", {
      reason: "validation-mismatch",
    });
  }

  const bankTransactionId = firstBodyString(body, "bank_tran_id");
  const paidAt = new Date();

  // Claim the payment state atomically. A repeated or concurrent callback
  // that loses this transition simply observes the winning state.
  const claimedPayment = await PaymentModel.findOneAndUpdate(
    { _id: payment._id, status: "Unpaid" },
    {
      $set: {
        status: "Paid",
        valId,
        paidAt,
        ...(bankTransactionId ? { sslczRequestId: bankTransactionId } : {}),
      },
    },
    { returnDocument: "after" },
  ).lean<PaymentRecord | null>();

  if (!claimedPayment) {
    const current = await PaymentModel.findById(payment._id).lean<
      PaymentRecord | null
    >();
    if (current?.status === "Paid") {
      return outcome("paid", current, "/payment/success");
    }
    return outcome("failed", current ?? payment, "/payment/fail", {
      reason: "payment-not-active",
    });
  }

  // Claim the slot before confirming the appointment so expiry cleanup and
  // payment callbacks cannot both win.
  const claimedSlot = await SlotModel.findOneAndUpdate(
    {
      _id: payment.slotId,
      $or: [
        { status: "booked" },
        {
          status: "held",
          $or: [
            { holdExpiresAt: null },
            { holdExpiresAt: { $gt: paidAt } },
          ],
        },
      ],
    },
    { $set: { status: "booked", holdExpiresAt: null } },
    { returnDocument: "after" },
  ).lean();

  if (!claimedSlot) {
    await rollbackPaidPayment(payment._id, "Unpaid");
    const currentAppointment = await AppointmentModel.findById(
      payment.appointmentId,
    )
      .select("status")
      .lean();
    return outcome(
      "failed",
      payment,
      "/payment/fail",
      {
        reason:
          currentAppointment?.status === "cancelled"
            ? "appointment-expired"
            : "slot-not-held",
      },
    );
  }

  const appointment = await AppointmentModel.findById(payment.appointmentId)
    .select("status")
    .lean();

  if (!appointment) {
    await SlotModel.updateOne(
      { _id: payment.slotId, status: "booked" },
      { $set: { status: "open", holdExpiresAt: null } },
    );
    await rollbackPaidPayment(payment._id, "Failed");
    return outcome("failed", payment, "/payment/fail", {
      reason: "appointment-not-found",
    });
  }

  if (appointment.status === "pending") {
    const confirmed = await AppointmentModel.findOneAndUpdate(
      { _id: payment.appointmentId, status: "pending" },
      { $set: { status: "confirmed" } },
      { returnDocument: "after" },
    );

    if (!confirmed) {
      const current = await AppointmentModel.findById(payment.appointmentId)
        .select("status")
        .lean();
      if (!current || current.status === "cancelled") {
        await SlotModel.updateOne(
          { _id: payment.slotId, status: "booked" },
          { $set: { status: "open", holdExpiresAt: null } },
        );
        await rollbackPaidPayment(payment._id, "Failed");
        return outcome("failed", payment, "/payment/fail", {
          reason: "appointment-expired",
        });
      }
    }
  } else if (appointment.status === "cancelled") {
    await SlotModel.updateOne(
      { _id: payment.slotId, status: "booked" },
      { $set: { status: "open", holdExpiresAt: null } },
    );
    await rollbackPaidPayment(payment._id, "Failed");
    return outcome("failed", payment, "/payment/fail", {
      reason: "appointment-expired",
    });
  }

  const updated = await PaymentModel.findById(payment._id).lean<
    PaymentRecord | null
  >();

  if (updated?.status === "Paid") {
    return outcome("paid", updated, "/payment/success");
  }

  return outcome("failed", updated ?? payment, "/payment/fail", {
    reason: "payment-update-failed",
  });
}

async function findPaymentByTransactionId(
  transactionId: string | undefined,
): Promise<PaymentRecord | null> {
  if (!transactionId) return null;
  return PaymentModel.findOne({ transactionId }).lean<PaymentRecord | null>();
}

export async function createBookingPayment(
  patientId: string,
  input: { slotId: string; symptoms?: string },
): Promise<BookingPaymentResult> {
  await releaseExpiredHolds();

  const patient = await UserModel.findById(patientId)
    .select("name email phone role status")
    .lean();

  if (!patient || patient.role !== "patient") {
    throw new AppError("Patient account is required", 403);
  }

  if (patient.status !== "active") {
    throw new AppError("Account is suspended", 403);
  }

  const now = new Date();
  const slot = await SlotModel.findOneAndUpdate(
    {
      _id: input.slotId,
      status: "open",
      startAt: { $gt: now },
    },
    {
      $set: {
        status: "held",
        holdExpiresAt: new Date(now.getTime() + PAYMENT_HOLD_MS),
      },
    },
    { returnDocument: "after" },
  ).lean<SlotRecord | null>();

  if (!slot) {
    const existing = await SlotModel.findById(input.slotId)
      .select("status startAt")
      .lean();

    if (!existing) {
      throw new AppError("Slot not found", 404);
    }
    if (existing.status !== "open") {
      throw new AppError("Slot is no longer available", 409);
    }
    throw new AppError("Slot start time must be in the future", 400);
  }

  const doctorProfile = await DoctorProfileModel.findOne({
    _id: slot.doctorId,
    verificationStatus: "approved",
  })
    .select("userId")
    .lean<DoctorProfileRecord | null>();

  const doctorUser = doctorProfile
    ? await UserModel.findOne({
        _id: doctorProfile.userId,
        role: "doctor",
        status: "active",
      })
        .select("_id")
        .lean()
    : null;

  if (!doctorProfile || !doctorUser) {
    await releaseHeldSlot(slot._id);
    throw new AppError("Doctor is not available for booking", 409);
  }

  const patientObjectId = new Types.ObjectId(patientId);
  const activeAppointment = await AppointmentModel.exists({
    patientId: patientObjectId,
    doctorId: slot.doctorId,
    status: { $in: ["pending", "confirmed", "in-progress"] },
  });

  if (activeAppointment) {
    await releaseHeldSlot(slot._id);
    throw new AppError(ACTIVE_APPOINTMENT_CONFLICT_MESSAGE, 409);
  }

  let appointment: AppointmentRecord | null = null;
  let payment: PaymentRecord | null = null;

  try {
    const createdAppointment = await AppointmentModel.create({
      patientId: patientObjectId,
      doctorId: slot.doctorId,
      slotId: slot._id,
      doctorName: slot.doctorName,
      clinic: slot.clinic,
      startAt: slot.startAt,
      endAt: slot.endAt,
      fee: slot.fee,
      mode: slot.mode,
      status: "pending",
      ...(input.symptoms ? { symptoms: input.symptoms } : {}),
    });
    appointment = createdAppointment.toObject() as AppointmentRecord;

    const createdPayment = await PaymentModel.create({
      appointmentId: appointment._id,
      slotId: slot._id,
      patientId: patientObjectId,
      doctorId: slot.doctorId,
      amount: slot.fee,
      currency: "BDT",
      status: "Unpaid",
      transactionId: generateTransactionId(),
    });
    payment = createdPayment.toObject() as PaymentRecord;

    const session = await createSslSession({
      paymentId: payment._id.toString(),
      transactionId: payment.transactionId,
      amount: payment.amount,
      currency: payment.currency,
      customerName: patient.name,
      customerEmail: patient.email,
      customerPhone: patient.phone,
      productName: `Consultation - ${slot.doctorName}`,
    });

    await PaymentModel.updateOne(
      { _id: payment._id },
      { $set: { sslczRequestId: session.sessionKey } },
    );

    payment.sslczRequestId = session.sessionKey;

    const appointmentDto = serializeAppointment(appointment);
    const paymentDto = serializePayment(payment, session.gatewayUrl);

    return {
      ...appointmentDto,
      appointment: appointmentDto,
      payment: paymentDto,
      paymentUrl: session.gatewayUrl,
    };
  } catch (error) {
    if (appointment) {
      await AppointmentModel.updateOne(
        { _id: appointment._id, status: "pending" },
        { $set: { status: "cancelled" } },
      );
    }
    if (payment) {
      await PaymentModel.updateOne(
        { _id: payment._id, status: "Unpaid" },
        { $set: { status: "Failed" } },
      );
    }
    await releaseHeldSlot(slot._id);

    if (isDuplicateKeyError(error)) {
      const fields = duplicateKeyFields(error);
      if ("patientId" in fields || "doctorId" in fields) {
        throw new AppError(ACTIVE_APPOINTMENT_CONFLICT_MESSAGE, 409);
      }
      if ("slotId" in fields) {
        throw new AppError("Slot is no longer available", 409);
      }
    }

    throw error;
  }
}

export async function handlePaymentCallback(
  kind: PaymentCallbackKind,
  body: Record<string, unknown>,
): Promise<PaymentCallbackOutcome> {
  await releaseExpiredHolds();

  const callbackStatus = firstBodyString(body, "status")?.toUpperCase();
  let effectiveKind: "success" | "fail" | "cancel" = "fail";

  if (kind === "success") {
    effectiveKind = "success";
  } else if (kind === "fail") {
    effectiveKind = "fail";
  } else if (kind === "cancel") {
    effectiveKind = "cancel";
  } else if (callbackStatus === "VALID" || callbackStatus === "VALIDATED") {
    effectiveKind = "success";
  } else if (callbackStatus === "CANCELLED" || callbackStatus === "CANCELED") {
    effectiveKind = "cancel";
  }

  const transactionId = firstBodyString(body, "tran_id");
  const payment = await findPaymentByTransactionId(transactionId);

  if (!payment) {
    return outcome("not-found", null, "/payment/fail", {
      reason: "payment-not-found",
    });
  }

  if (effectiveKind === "success") {
    if (payment.status === "Paid") {
      return outcome("paid", payment, "/payment/success");
    }

    const valId = firstBodyString(body, "val_id");
    if (!valId) {
      return outcome("failed", payment, "/payment/fail", {
        reason: "missing-validation-id",
      });
    }

    return processVerifiedSuccess(payment, valId, body);
  }

  if (payment.status === "Paid") {
    return outcome("paid", payment, "/payment/success");
  }

  if (payment.status === "Unpaid") {
    await cancelUnpaidPayment(
      payment,
      effectiveKind === "cancel" ? "Cancelled" : "Failed",
    );
  }

  if (effectiveKind === "cancel") {
    return outcome("cancelled", payment, "/payment/cancel");
  }

  return outcome("failed", payment, "/payment/fail");
}

export async function getPaymentStatus(
  requester: { id: string; role: string },
  paymentId: string,
): Promise<{
  payment: PaymentDto;
  holdExpiresAt: string | null;
}> {
  await releaseExpiredHolds();

  const payment = await PaymentModel.findById(paymentId).lean<
    PaymentRecord | null
  >();

  if (!payment) {
    throw new AppError("Payment record not found", 404);
  }

  if (
    requester.role !== "admin" &&
    payment.patientId.toString() !== requester.id
  ) {
    throw new AppError("Payment record not found", 404);
  }

  const slot = await SlotModel.findById(payment.slotId)
    .select("holdExpiresAt")
    .lean();

  return {
    payment: serializePayment(payment),
    holdExpiresAt: slot?.holdExpiresAt
      ? slot.holdExpiresAt.toISOString()
      : null,
  };
}
