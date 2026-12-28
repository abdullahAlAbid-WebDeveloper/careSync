import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  cancelPatientAppointmentHandler,
  cancelPatientPaymentHandler,
  getPatientAppointmentsHandler,
  getPatientClinicalRecordHandler,
  getPatientClinicalRecordsHandler,
  getPatientPaymentReceiptHandler,
  getPatientPaymentsHandler,
  getPatientProfileHandler,
  getSavedDoctorsHandler,
  removeSavedDoctorHandler,
  saveDoctorHandler,
  updatePatientProfileHandler,
} from "./patient.controller.js";
import { createReviewHandler } from "../reviews/review.controller.js";

const patientRouter = Router();

// All patient routes require a verified patient account
patientRouter.use(requireAuth, requireRole("patient"));

patientRouter.get("/appointments", getPatientAppointmentsHandler);
patientRouter.post(
  "/appointments/:id/cancel",
  cancelPatientAppointmentHandler,
);
patientRouter.post("/appointments/:id/review", createReviewHandler);
patientRouter.get("/prescriptions", getPatientClinicalRecordsHandler);
patientRouter.get(
  "/prescriptions/:appointmentId",
  getPatientClinicalRecordHandler,
);
patientRouter.get("/payments", getPatientPaymentsHandler);
patientRouter.post(
  "/payments/:paymentId/cancel",
  cancelPatientPaymentHandler,
);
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
