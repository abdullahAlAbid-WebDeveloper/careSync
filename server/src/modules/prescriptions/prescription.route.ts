import { Router } from "express";
import { requireAuth, requireRole } from "../../auth/auth.middleware.js";
import {
  createPrescriptionHandler,
  getPrescriptionsForDoctorHandler,
} from "./prescription.controller.js";

const prescriptionsRouter = Router();

// GET /api/doctors/me/prescriptions - Get all prescriptions for the logged-in doctor
prescriptionsRouter.get(
  "/",
  requireAuth,
  requireRole("doctor"),
  getPrescriptionsForDoctorHandler,
);

// POST /api/doctors/me/prescriptions - Create or update a prescription
prescriptionsRouter.post(
  "/",
  requireAuth,
  requireRole("doctor"),
  createPrescriptionHandler,
);

export default prescriptionsRouter;