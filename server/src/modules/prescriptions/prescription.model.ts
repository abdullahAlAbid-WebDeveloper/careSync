import { Schema, Types, model } from "mongoose";

export interface PrescriptionDocument {
  appointmentId: Types.ObjectId;
  diagnosis: string;
  medicines: {
    name: string;
    dose: string;
    frequency: string;
    duration: string;
  }[];
  notes?: string;
  issuedAt: Date;
  issuedBy: Types.ObjectId;
}

const prescriptionSchema = new Schema<PrescriptionDocument>(
  {
    appointmentId: {
      type: Schema.Types.ObjectId,
      ref: "Appointment",
      required: true,
      unique: true,
      index: true,
    },
    diagnosis: {
      type: String,
      required: true,
      trim: true,
    },
    medicines: [
      {
        name: { type: String, required: true, trim: true },
        dose: { type: String, required: true, trim: true },
        frequency: { type: String, required: true, trim: true },
        duration: { type: String, required: true, trim: true },
      },
    ],
    notes: { type: String, trim: true, maxlength: 3000 },
    issuedAt: {
      type: Date,
      default: Date.now,
    },
    issuedBy: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
    },
  },
  {
    collection: "prescriptions",
    timestamps: true,
    versionKey: false,
  },
);

export const PrescriptionModel = model<PrescriptionDocument>("Prescription", prescriptionSchema);