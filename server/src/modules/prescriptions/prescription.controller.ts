import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createPrescription,
  listDoctorPrescriptions,
} from "./prescription.service.js";
import { createPrescriptionSchema } from "./prescription.validation.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const createPrescriptionHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = createPrescriptionSchema.parse(req.body);
  const prescription = await createPrescription(requireUserId(req), input);

  res.status(201).json({
    success: true,
    data: prescription,
    message: "Prescription issued",
  });
};

export const getPrescriptionsForDoctorHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const result = await listDoctorPrescriptions(requireUserId(req));

  res.status(200).json({
    success: true,
    data: result,
    message: "Prescriptions retrieved",
  });
};
