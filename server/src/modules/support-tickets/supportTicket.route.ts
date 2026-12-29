import { Router } from "express";
import { optionalAuth } from "../auth/auth.middleware.js";
import { createSupportTicketHandler } from "./supportTicket.controller.js";

const supportTicketRouter = Router();

supportTicketRouter.post("/", optionalAuth, createSupportTicketHandler);

export default supportTicketRouter;
