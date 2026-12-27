import { Schema, Types, model } from "mongoose";

export const APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "in-progress",
  "completed",
  "cancelled",
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

export const ACTIVE_APPOINTMENT_STATUSES = [
  "pending",
  "confirmed",
  "in-progress",
] as const satisfies readonly AppointmentStatus[];

export const ATTENDANCE_STATUSES = ["pending", "present", "absent"] as const;

export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];

export interface AppointmentDocument {
  patientId: Types.ObjectId;
  doctorId: Types.ObjectId;
  slotId: Types.ObjectId;
  doctorName: string;
  clinic: string;
  startAt: Date;
  endAt: Date;
  fee: number;
  mode: "online" | "in-person";
  status: AppointmentStatus;
  symptoms?: string;
  attendance: AttendanceStatus;
  prescription?: string;
  consultationNotes?: string;
  createdAt?: Date;
  updatedAt?: Date;
}

const appointmentSchema = new Schema<AppointmentDocument>(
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
    slotId: {
      type: Schema.Types.ObjectId,
      ref: "Slot",
      required: true,
      index: true,
    },
    doctorName: { type: String, required: true, trim: true },
    clinic: { type: String, required: true, trim: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    fee: { type: Number, required: true, min: 0 },
    mode: {
      type: String,
      enum: ["online", "in-person"],
      required: true,
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: "confirmed",
      required: true,
      index: true,
    },
    symptoms: { type: String, trim: true, maxlength: 1000 },
    attendance: {
      type: String,
      enum: ATTENDANCE_STATUSES,
      default: "pending",
      required: true,
    },
    prescription: { type: String, trim: true, maxlength: 3000 },
    consultationNotes: { type: String, trim: true, maxlength: 3000 },
  },
  {
    collection: "appointments",
    timestamps: true,
    versionKey: false,
  },
);

appointmentSchema.index(
  { patientId: 1, doctorId: 1 },
  {
    name: "one_active_appointment_per_patient_doctor",
    unique: true,
    partialFilterExpression: {
      status: { $in: [...ACTIVE_APPOINTMENT_STATUSES] },
    },
  },
);

appointmentSchema.index(
  { slotId: 1 },
  {
    name: "one_active_appointment_per_slot",
    unique: true,
    partialFilterExpression: {
      status: { $in: [...ACTIVE_APPOINTMENT_STATUSES] },
    },
  },
);

export const AppointmentModel = model<AppointmentDocument>(
  "Appointment",
  appointmentSchema,
);
