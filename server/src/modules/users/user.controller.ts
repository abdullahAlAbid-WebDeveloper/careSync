import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { updateMyProfile } from "./user.service.js";
import { updateProfileSchema } from "./user.validation.js";

export const getMe = (req: Request, res: Response): void => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  res.status(200).json({
    success: true,
    data: req.user,
    message: "Current user retrieved",
  });
};

export const updateMe = async (
  req: Request,
  res: Response,
): Promise<void> => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }

  const input = updateProfileSchema.parse(req.body);
  const user = await updateMyProfile(req.user.id, input);

  res.status(200).json({
    success: true,
    data: user,
    message: "Profile updated",
  });
};
