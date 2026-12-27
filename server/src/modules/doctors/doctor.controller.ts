import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createDoctorProfile,
  getMyDoctorProfile,
  getPublicDoctorById,
  listPublicDoctors,
  updateMyDoctorProfile,
} from "./doctor.service.js";
import {
  createDoctorProfileSchema,
  doctorIdParamSchema,
  listDoctorsQuerySchema,
  updateDoctorProfileSchema,
} from "./doctor.validation.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const getDoctors = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = listDoctorsQuerySchema.parse(req.query);
  const data = await listPublicDoctors(query);

  res.status(200).json({
    success: true,
    data: {
      ...data,
      page: data.pagination.page,
      totalPages: data.pagination.totalPages,
      total: data.pagination.total,
    },
    message: "Doctors retrieved",
  });
};

export const getDoctorById = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { doctorId } = doctorIdParamSchema.parse(req.params);
  const doctor = await getPublicDoctorById(doctorId);

  res.status(200).json({
    success: true,
    data: doctor,
    message: "Doctor retrieved",
  });
};

export const getMyProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const profile = await getMyDoctorProfile(requireUserId(req));

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  res.status(200).json({
    success: true,
    data: profile,
    message: "Doctor profile retrieved",
  });
};

export const createMyProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = createDoctorProfileSchema.parse(req.body);
  const profile = await createDoctorProfile(requireUserId(req), input);

  res.status(201).json({
    success: true,
    data: profile,
    message: "Doctor profile submitted for verification",
  });
};

export const updateMyProfile = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = updateDoctorProfileSchema.parse(req.body);
  const profile = await updateMyDoctorProfile(requireUserId(req), input);

  res.status(200).json({
    success: true,
    data: profile,
    message: "Doctor profile updated",
  });
};
