import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  getDoctorQueueHandler,
  updateDoctorQueueEntryHandler,
} from "../appointments/appointment.controller.js";
import { getDoctorSlotsHandler } from "../slots/slot.controller.js";
import {
  createMyProfile,
  getDoctorById,
  getDoctors,
  getMyProfile,
  updateMyProfile,
} from "./doctor.controller.js";
import prescriptionsRouter from "../prescriptions/prescription.route.js";
import analyticsRouter from "../analytics/analytics.route.js";

const doctorRouter = Router();

doctorRouter.get("/", getDoctors);

doctorRouter.get(
  "/me",
  requireAuth,
  requireRole("doctor"),
  getMyProfile,
);
doctorRouter.post(
  "/me",
  requireAuth,
  requireRole("doctor"),
  createMyProfile,
);
doctorRouter.patch(
  "/me",
  requireAuth,
  requireRole("doctor"),
  updateMyProfile,
);
doctorRouter.get(
  "/me/queue",
  requireAuth,
  requireRole("doctor"),
  getDoctorQueueHandler,
);
doctorRouter.patch(
  "/me/queue/:id",
  requireAuth,
  requireRole("doctor"),
  updateDoctorQueueEntryHandler,
);
doctorRouter.use("/me/prescriptions", prescriptionsRouter);
doctorRouter.use("/me/analytics", analyticsRouter);

doctorRouter.get("/:doctorId/slots", getDoctorSlotsHandler);
doctorRouter.get("/:doctorId", getDoctorById);

export default doctorRouter;
