import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { createSupportTicket } from "./supportTicket.service.js";
import { createSupportTicketSchema } from "./supportTicket.validation.js";

export const createSupportTicketHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const input = createSupportTicketSchema.parse(req.body);
  const ticket = await createSupportTicket(req.user.id, input);

  res.status(201).json({
    success: true,
    data: ticket,
    message: "Support ticket submitted",
  });
};
