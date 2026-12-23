import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { createSupportTicketHandler } from "./supportTicket.controller.js";

const supportTicketRouter = Router();

supportTicketRouter.post("/", requireAuth, createSupportTicketHandler);

export default supportTicketRouter;
