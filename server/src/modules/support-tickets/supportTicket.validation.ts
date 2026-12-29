import { z } from "zod";
import { TICKET_CATEGORIES } from "./supportTicket.model.js";

export const createSupportTicketSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().max(150).optional(),
  subject: z.string().trim().min(3).max(150),
  message: z.string().trim().min(10).max(2000),
  category: z.enum(TICKET_CATEGORIES).optional().default("other"),
});

export type CreateSupportTicketInput = z.infer<
  typeof createSupportTicketSchema
>;
