import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { getDoctorAnalytics } from "./analytics.service.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const getDoctorAnalyticsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const data = await getDoctorAnalytics(requireUserId(req));

  res.status(200).json({
    success: true,
    data,
    message: "Doctor analytics retrieved",
  });
};
