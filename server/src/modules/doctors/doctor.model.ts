import { Schema, Types, model } from "mongoose";

export const VERIFICATION_STATUSES = [
  "pending",
  "approved",
  "rejected",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export interface DoctorProfileDocument {
  userId: Types.ObjectId;
  departmentId: Types.ObjectId;
  specialty: string;
  clinic: string;
  location: string;
  fee: number;
  registrationNumber: string;
  licenseDocument: string;
  experience: number;
  bio?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  rating: number;
  slotLockUntil?: Date;
  slotLockToken?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const doctorProfileSchema = new Schema<DoctorProfileDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
      index: true,
    },
    departmentId: {
      type: Schema.Types.ObjectId,
      ref: "Department",
      required: true,
      index: true,
    },
    specialty: { type: String, required: true, trim: true },
    clinic: { type: String, required: true, trim: true },
    location: { type: String, required: true, trim: true },
    fee: { type: Number, required: true, min: 0 },
    registrationNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    licenseDocument: { type: String, required: true, trim: true },
    experience: { type: Number, required: true, min: 0, max: 70 },
    bio: { type: String, trim: true, maxlength: 2000 },
    verificationStatus: {
      type: String,
      enum: VERIFICATION_STATUSES,
      default: "pending",
      required: true,
      index: true,
    },
    rejectionReason: { type: String, trim: true, maxlength: 500 },
    rating: { type: Number, default: 0, min: 0, max: 5 },
    slotLockUntil: { type: Date, select: false },
    slotLockToken: { type: String, select: false },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const DoctorProfileModel = model<DoctorProfileDocument>(
  "DoctorProfile",
  doctorProfileSchema,
);
