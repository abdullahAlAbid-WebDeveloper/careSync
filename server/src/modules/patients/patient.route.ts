import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  cancelPatientAppointmentHandler,
  getPatientAppointmentsHandler,
  getPatientPaymentReceiptHandler,
  getPatientPaymentsHandler,
  getSavedDoctorsHandler,
  getPatientProfileHandler,
  removeSavedDoctorHandler,
  saveDoctorHandler,
  updatePatientProfileHandler,
} from "./patient.controller.js";

const patientRouter = Router();

// All patient routes require a verified patient account
patientRouter.use(requireAuth, requireRole("patient"));

patientRouter.get("/appointments", getPatientAppointmentsHandler);
patientRouter.post(
  "/appointments/:id/cancel",
  cancelPatientAppointmentHandler,
);
patientRouter.get("/payments", getPatientPaymentsHandler);
patientRouter.get(
  "/payments/:paymentId/receipt",
  getPatientPaymentReceiptHandler,
);
patientRouter.get("/saved-doctors", getSavedDoctorsHandler);
patientRouter.post("/saved-doctors", saveDoctorHandler);
patientRouter.delete("/saved-doctors/:doctorId", removeSavedDoctorHandler);
patientRouter.get("/profile", getPatientProfileHandler);
patientRouter.patch("/profile", updatePatientProfileHandler);

export default patientRouter;
