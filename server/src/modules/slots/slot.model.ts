import { Schema, Types, model } from "mongoose";

export const SLOT_MODES = ["online", "in-person"] as const;
export type SlotMode = (typeof SLOT_MODES)[number];

export const SLOT_STATUSES = ["open", "held", "booked"] as const;
export type SlotStatus = (typeof SLOT_STATUSES)[number];

export interface SlotDocument {
  doctorId: Types.ObjectId;
  doctorName: string;
  clinic: string;
  startAt: Date;
  endAt: Date;
  fee: number;
  mode: SlotMode;
  status: SlotStatus;
  holdExpiresAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

const slotSchema = new Schema<SlotDocument>(
  {
    doctorId: {
      type: Schema.Types.ObjectId,
      ref: "DoctorProfile",
      required: true,
      index: true,
    },
    doctorName: { type: String, required: true, trim: true },
    clinic: { type: String, required: true, trim: true },
    startAt: { type: Date, required: true, index: true },
    endAt: { type: Date, required: true },
    fee: { type: Number, required: true, min: 0 },
    mode: { type: String, enum: SLOT_MODES, required: true },
    status: {
      type: String,
      enum: SLOT_STATUSES,
      default: "open",
      required: true,
      index: true,
    },
    holdExpiresAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

slotSchema.index(
  { doctorId: 1, startAt: 1 },
  { unique: true }
);

export const SlotModel = model<SlotDocument>("Slot", slotSchema);
