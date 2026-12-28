import { Router, type NextFunction, type Request, type Response } from "express";
import { aiRateLimiter } from "../../middlewares/rateLimiter.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { safeUntrustedInputSchema } from "./gemini.module.js";
import { getAISuggestions, type DoctorSuggestion } from "./ai.service.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";

const aiRouter = Router();

// AI assistant endpoint - requires authentication and is rate limited
aiRouter.post(
  "/suggestions",
  requireAuth,
  aiRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = safeUntrustedInputSchema.parse(req.body);

      // Real approved doctors from MongoDB, never invented
      const approvedDoctors = await DoctorProfileModel.find({
        verificationStatus: "approved",
      })
        .limit(5)
        .select("specialty userId")
        .populate("userId", "name")
        .lean();

      const suggestions: DoctorSuggestion[] = approvedDoctors.map((doc) => ({
        id: String(doc._id),
        name:
          (doc.userId as unknown as { name?: string } | null)?.name ??
          "Verified specialist",
        specialty: doc.specialty || "General Medicine",
      }));

      const result = await getAISuggestions(validated.query, suggestions);

      res.status(200).json({
        success: true,
        data: result,
      });
    } catch (error: unknown) {
      next(error);
    }
  },
);

export default aiRouter;
