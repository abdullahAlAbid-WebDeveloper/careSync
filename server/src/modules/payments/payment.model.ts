import { Schema, Types, model } from "mongoose";

export interface PaymentDocument {
  appointmentId: Types.ObjectId;
  slotId: Types.ObjectId;
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  amount: number;
  status: "pending" | "completed" | "cancelled" | "failed";
  transactionId: string | null;
  sslczRequestId: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const paymentSchema = new Schema<PaymentDocument>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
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
    },
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    status: {
      type: String,
      enum: ["pending", "completed", "cancelled", "failed"],
      default: "pending",
    },
    transactionId: {
      type: String,
      default: null,
    },
    sslczRequestId: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const PaymentModel = model<PaymentDocument>("Payment", paymentSchema);