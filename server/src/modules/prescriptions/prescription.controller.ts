import { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createPrescription,
  getPrescriptionsForDoctor,
} from "./prescription.service.js";

export const createPrescriptionHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    const { appointmentId, diagnosis, medicines, notes } = req.body;

    if (!appointmentId || !diagnosis || !medicines || !Array.isArray(medicines) || medicines.length === 0) {
      throw new AppError("Missing required fields: appointmentId, diagnosis, and medicines are required", 400);
    }

    // Get the doctor's profile ID from the authenticated user
    if (!req.user || !req.user.id) {
      throw new AppError("Authentication required", 401);
    }

    const prescription = await createPrescription(
      appointmentId,
      diagnosis,
      medicines,
      notes,
      new Types.ObjectId(req.user.id)
    );

    res.status(201).json({
      success: true,
      data: prescription,
      message: "Prescription created/updated successfully",
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.status).json({
        success: false,
        message: error.message,
      });
    } else {
      res.status(500).json({
        success: false,
        message: error.message || "Failed to create/update prescription",
      });
    }
  }
};

export const getPrescriptionsForDoctorHandler = async (
  req: Request,
  res: Response
): Promise<void> => {
  try {
    if (!req.user || !req.user.id) {
      throw new AppError("Authentication required", 401);
    }

    const doctorId = new Types.ObjectId(req.user.id);
    const result = await getPrescriptionsForDoctor(doctorId);

    res.status(200).json({
      success: true,
      data: result,
      message: "Prescriptions retrieved successfully",
    });
  } catch (error: any) {
    if (error instanceof AppError) {
      res.status(error.status).json({
        success: false,
        message: error.message,
      });
    } else {
      res.status(500).json({
        success: false,
        message: error.message || "Failed to retrieve prescriptions",
      });
    }
  }
};