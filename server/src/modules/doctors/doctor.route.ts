import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  getDoctorQueueHandler,
  updateDoctorQueueEntryHandler,
} from "../appointments/appointment.controller.js";
import { getDoctorSlotsHandler } from "../slots/slot.controller.js";
import {
  getMyDoctorReviewsHandler,
  getPublicDoctorReviewsHandler,
} from "../reviews/review.controller.js";
import {
  createMyProfile,
  getDoctorById,
  getDoctors,
  getMyProfile,
  updateMyProfile,
} from "./doctor.controller.js";
import prescriptionsRouter from "../prescriptions/prescription.route.js";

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
doctorRouter.get(
  "/me/reviews",
  requireAuth,
  requireRole("doctor"),
  getMyDoctorReviewsHandler,
);
doctorRouter.use("/me/prescriptions", prescriptionsRouter);

doctorRouter.get("/:doctorId/slots", getDoctorSlotsHandler);
doctorRouter.get("/:doctorId/reviews", getPublicDoctorReviewsHandler);
doctorRouter.get("/:doctorId", getDoctorById);

export default doctorRouter;
