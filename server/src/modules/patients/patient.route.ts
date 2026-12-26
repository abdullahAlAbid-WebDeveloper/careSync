import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getPatientAppointmentsHandler,
  getPatientPaymentsHandler,
  getSavedDoctorsHandler,
  getPatientProfileHandler,
  updatePatientProfileHandler,
} from "./patient.controller.js";

const patientRouter = Router();

// All patient routes require authentication
patientRouter.use(requireAuth);

patientRouter.get("/appointments", getPatientAppointmentsHandler);
patientRouter.get("/payments", getPatientPaymentsHandler);
patientRouter.get("/saved-doctors", getSavedDoctorsHandler);
patientRouter.get("/profile", getPatientProfileHandler);
patientRouter.patch("/profile", updatePatientProfileHandler);

export default patientRouter;
