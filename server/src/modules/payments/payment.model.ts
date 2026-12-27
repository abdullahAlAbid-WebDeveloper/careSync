import { Schema, Types, model } from "mongoose";

export const PAYMENT_STATUSES = [
  "Unpaid",
  "Paid",
  "Failed",
  "Cancelled",
  "Refunded",
] as const;

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface PaymentDocument {
  appointmentId: Types.ObjectId;
  slotId: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  amount: number;
  currency: string;
  status: PaymentStatus;
  transactionId: string;
  sslczRequestId: string | null;
  valId: string | null;
  paidAt: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const paymentSchema = new Schema<PaymentDocument>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
      index: true,
    },
    slotId: {
      type: Schema.Types.ObjectId,
      ref: "Slot",
      required: true,
    },
    patientId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    currency: {
      type: String,
      default: "BDT",
      required: true,
    },
    status: {
      type: String,
      enum: PAYMENT_STATUSES,
      default: "Unpaid",
      required: true,
      index: true,
    },
    transactionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    sslczRequestId: {
      type: String,
      default: null,
    },
    valId: {
      type: String,
      default: null,
    },
    paidAt: {
      type: Date,
      default: null,
    },
  },
  {
    collection: "payments",
    timestamps: true,
    versionKey: false,
  },
);

export const PaymentModel = model<PaymentDocument>("Payment", paymentSchema);
