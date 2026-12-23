import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import { getDoctorSlotsHandler } from "../slots/slot.controller.js";
import {
  createMyProfile,
  getDoctors,
  getMyProfile,
  updateMyProfile,
} from "./doctor.controller.js";

const doctorRouter = Router();

doctorRouter.get("/", getDoctors);
doctorRouter.get("/:doctorId/slots", getDoctorSlotsHandler);

doctorRouter.get(
  "/me",
  requireAuth,
  requireRole("operator"),
  getMyProfile,
);
doctorRouter.post(
  "/me",
  requireAuth,
  requireRole("operator"),
  createMyProfile,
);
doctorRouter.patch(
  "/me",
  requireAuth,
  requireRole("operator"),
  updateMyProfile,
);

export default doctorRouter;
