import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";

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
