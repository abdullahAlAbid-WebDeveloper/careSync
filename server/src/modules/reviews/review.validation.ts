import { z } from "zod";
import { objectIdSchema, queryInteger } from "../../utils/validation.js";

export const createReviewSchema = z
  .object({
    rating: z
      .number({ error: "Rating is required" })
      .int("Rating must be a whole number")
      .min(1, "Rating must be between 1 and 5")
      .max(5, "Rating must be between 1 and 5"),
    comment: z
      .string()
      .trim()
      .max(1000, "Comment must be 1000 characters or fewer")
      .optional(),
  })
  .strict();

export const reviewListQuerySchema = z.object({
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 10, min: 1, max: 50 }),
});

export const doctorReviewsParamsSchema = z.object({
  doctorId: objectIdSchema,
});

export type CreateReviewInput = z.infer<typeof createReviewSchema>;
export type ReviewListQuery = z.infer<typeof reviewListQuerySchema>;
