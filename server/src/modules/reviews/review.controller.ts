import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { idParamSchema } from "../../utils/validation.js";
import {
  createReview,
  getMyDoctorReviews,
  getPublicDoctorReviews,
} from "./review.service.js";
import {
  createReviewSchema,
  doctorReviewsParamsSchema,
  reviewListQuerySchema,
} from "./review.validation.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const createReviewHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const input = createReviewSchema.parse(req.body);
  const review = await createReview(requireUserId(req), id, input);

  res.status(201).json({
    success: true,
    data: review,
    message: "Thank you for sharing your feedback",
  });
};

export const getPublicDoctorReviewsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { doctorId } = doctorReviewsParamsSchema.parse(req.params);
  const query = reviewListQuerySchema.parse(req.query);
  const data = await getPublicDoctorReviews(doctorId, query);

  res.status(200).json({
    success: true,
    data,
    message: "Doctor reviews retrieved",
  });
};

export const getMyDoctorReviewsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = reviewListQuerySchema.parse(req.query);
  const data = await getMyDoctorReviews(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Patient feedback retrieved",
  });
};
