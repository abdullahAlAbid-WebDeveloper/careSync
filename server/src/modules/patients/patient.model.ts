import { Schema, model, type Types } from "mongoose";

export interface PatientDocument {
  userId: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const patientSchema = new Schema<PatientDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
  },
  {
    collection: "patient",
    timestamps: true,
    versionKey: false,
  },
);

export const PatientModel = model<PatientDocument>("Patient", patientSchema);
