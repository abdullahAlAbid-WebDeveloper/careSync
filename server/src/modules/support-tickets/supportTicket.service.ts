import { Types } from "mongoose";
import {
  SupportTicketModel,
  type SupportTicketDocument,
} from "./supportTicket.model.js";
import type { CreateSupportTicketInput } from "./supportTicket.validation.js";

type SupportTicketRecord = SupportTicketDocument & { _id: Types.ObjectId };

export function serializeSupportTicket(ticket: SupportTicketRecord) {
  return {
    id: ticket._id.toString(),
    userId: ticket.userId?.toString() ?? null,
    name: ticket.name ?? null,
    email: ticket.email ?? null,
    subject: ticket.subject,
    message: ticket.message,
    category: ticket.category,
    status: ticket.status,
    createdAt: ticket.createdAt?.toISOString(),
    updatedAt: ticket.updatedAt?.toISOString(),
  };
}

export async function createSupportTicket(
  userId: string | undefined,
  input: CreateSupportTicketInput,
) {
  const ticket = await SupportTicketModel.create({
    ...input,
    ...(userId ? { userId: new Types.ObjectId(userId) } : {}),
  });

  return serializeSupportTicket(ticket.toObject());
}
