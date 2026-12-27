import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { idParamSchema } from "../../utils/validation.js";
import {
  cancelPatientPendingAppointment,
  cancelPatientPayment,
  getPatientAppointments,
  getPatientClinicalRecord,
  getPatientClinicalRecords,
  getPatientPaymentReceipt,
  getPatientPayments,
  getPatientProfile,
  getSavedDoctors,
  removeSavedDoctor,
  saveDoctor,
  updatePatientProfile,
} from "./patient.service.js";
import {
  patientClinicalRecordParamsSchema,
  patientListQuerySchema,
  patientPaymentParamsSchema,
  patientProfileUpdateSchema,
  savedDoctorParamsSchema,
  saveDoctorSchema,
} from "./patient.validation.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const getPatientAppointmentsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = patientListQuerySchema.parse(req.query);
  const data = await getPatientAppointments(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Patient appointments retrieved",
  });
};

export const cancelPatientAppointmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const data = await cancelPatientPendingAppointment(requireUserId(req), id);

  res.status(200).json({
    success: true,
    data,
    message: "Appointment cancelled",
  });
};

export const getPatientPaymentsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = patientListQuerySchema.parse(req.query);
  const data = await getPatientPayments(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Patient payments retrieved",
  });
};

export const getPatientPaymentReceiptHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { paymentId } = patientPaymentParamsSchema.parse(req.params);
  const data = await getPatientPaymentReceipt(requireUserId(req), paymentId);

  res.status(200).json({
    success: true,
    data,
    message: "Receipt retrieved",
  });
};

export const cancelPatientPaymentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { paymentId } = patientPaymentParamsSchema.parse(req.params);
  const data = await cancelPatientPayment(requireUserId(req), paymentId);

  res.status(200).json({
    success: true,
    data,
    message: "Payment and appointment cancelled successfully",
  });
};

export const getSavedDoctorsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = patientListQuerySchema.parse(req.query);
  const data = await getSavedDoctors(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Saved doctors retrieved",
  });
};

export const saveDoctorHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = saveDoctorSchema.parse(req.body);
  const result = await saveDoctor(requireUserId(req), input);

  res.status(result.created ? 201 : 200).json({
    success: true,
    data: result.savedDoctor,
    message: result.created ? "Doctor saved" : "Doctor already saved",
  });
};

export const removeSavedDoctorHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { doctorId } = savedDoctorParamsSchema.parse(req.params);
  const data = await removeSavedDoctor(requireUserId(req), doctorId);

  res.status(200).json({
    success: true,
    data,
    message: "Doctor removed from saved list",
  });
};

export const getPatientProfileHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const data = await getPatientProfile(requireUserId(req));

  res.status(200).json({
    success: true,
    data,
    message: "Patient profile retrieved",
  });
};

export const updatePatientProfileHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = patientProfileUpdateSchema.parse(req.body);
  const data = await updatePatientProfile(requireUserId(req), input);

  res.status(200).json({
    success: true,
    data,
    message: "Patient profile updated",
  });
};

export const getPatientClinicalRecordsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = patientListQuerySchema.parse(req.query);
  const data = await getPatientClinicalRecords(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Clinical records retrieved",
  });
};

export const getPatientClinicalRecordHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { appointmentId } = patientClinicalRecordParamsSchema.parse(req.params);
  const data = await getPatientClinicalRecord(requireUserId(req), appointmentId);

  res.status(200).json({
    success: true,
    data,
    message: "Clinical record retrieved",
  });
};
