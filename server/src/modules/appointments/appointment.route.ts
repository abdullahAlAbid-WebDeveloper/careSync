import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  createAppointmentHandler,
  getMyAppointmentsHandler,
} from "./appointment.controller.js";

const appointmentRouter = Router();

appointmentRouter.use(requireAuth, requireRole("patient"));

appointmentRouter.post("/", createAppointmentHandler);
appointmentRouter.get("/me", getMyAppointmentsHandler);

export default appointmentRouter;
