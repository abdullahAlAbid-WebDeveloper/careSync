import { Router, type NextFunction, type Request, type Response } from "express";
import { aiRateLimiter } from "../../middlewares/rateLimiter.js";
import { requireAuth } from "../auth/auth.middleware.js";
import { safeUntrustedInputSchema } from "./gemini.module.js";
import { getAISuggestions } from "./ai.service.js";

const aiRouter = Router();

// AI assistant endpoint - requires authentication and is rate limited
aiRouter.post(
  "/suggestions",
  requireAuth,
  aiRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const validated = safeUntrustedInputSchema.parse(req.body);

      // TODO: replace with approved doctors loaded from MongoDB
      const approvedDoctors = [
        { id: "1", name: "Rahman", specialty: "Cardiology" },
        { id: "2", name: "Islam", specialty: "General Medicine" },
        { id: "3", name: "Khan", specialty: "Orthopedics" },
      ];

      const result = await getAISuggestions(validated.query, approvedDoctors);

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
