import { Schema, model, type Types } from "mongoose";

export interface SavedDoctorDocument {
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  createdAt?: Date;
  updatedAt?: Date;
}

const savedDoctorSchema = new Schema<SavedDoctorDocument>(
  {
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
  },
  {
    collection: "saveddoctors",
    timestamps: true,
    versionKey: false,
  },
);

savedDoctorSchema.index(
  { patientId: 1, doctorId: 1 },
  { unique: true },
);

export const SavedDoctorModel = model<SavedDoctorDocument>(
  "SavedDoctor",
  savedDoctorSchema,
);
