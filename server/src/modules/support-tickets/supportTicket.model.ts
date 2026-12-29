import { Schema, Types, model } from "mongoose";

export const TICKET_CATEGORIES = [
  "account",
  "appointment",
  "billing",
  "technical",
  "other",
] as const;
export type TicketCategory = (typeof TICKET_CATEGORIES)[number];

export const TICKET_STATUSES = [
  "open",
  "in_progress",
  "resolved",
  "closed",
] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];

export interface SupportTicketDocument {
  userId?: Types.ObjectId;
  name?: string;
  email?: string;
  subject: string;
  message: string;
  category: TicketCategory;
  status: TicketStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

const supportTicketSchema = new Schema<SupportTicketDocument>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    name: { type: String, trim: true, maxlength: 100 },
    email: { type: String, trim: true, lowercase: true, maxlength: 150 },
    subject: { type: String, required: true, trim: true, maxlength: 150 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    category: {
      type: String,
      enum: TICKET_CATEGORIES,
      default: "other",
      required: true,
    },
    status: {
      type: String,
      enum: TICKET_STATUSES,
      default: "open",
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

export const SupportTicketModel = model<SupportTicketDocument>(
  "SupportTicket",
  supportTicketSchema,
);
