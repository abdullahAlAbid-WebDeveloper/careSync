import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import {
  getPatientAppointmentsHandler,
  getPatientPaymentsHandler,
  getSavedDoctorsHandler,
} from "./patient.controller.js";

const patientRouter = Router();

// All patient routes require authentication
patientRouter.use(requireAuth);

patientRouter.get("/appointments", getPatientAppointmentsHandler);
patientRouter.get("/payments", getPatientPaymentsHandler);
patientRouter.get("/saved-doctors", getSavedDoctorsHandler);

export default patientRouter;
