import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  getPatientAppointments,
  getPatientPayments,
  getSavedDoctors,
} from "./patient.service.js";
import { patientListQuerySchema } from "./patient.validation.js";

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
