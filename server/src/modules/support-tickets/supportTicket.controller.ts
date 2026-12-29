import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { createSupportTicket } from "./supportTicket.service.js";
import { createSupportTicketSchema } from "./supportTicket.validation.js";

export const createSupportTicketHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = createSupportTicketSchema.parse(req.body);

  // Signed-out visitors can submit a contact ticket as long as they provide
  // their name and email; signed-in users are linked through req.user.
  if (!req.user && (!input.name || !input.email)) {
    throw new AppError("Authentication required", 401);
  }

  const ticket = await createSupportTicket(req.user?.id, input);

  res.status(201).json({
    success: true,
    data: ticket,
    message: "Support ticket submitted",
  });
};
