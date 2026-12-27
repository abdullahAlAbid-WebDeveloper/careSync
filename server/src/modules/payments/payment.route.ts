import { Router, type NextFunction, type Request, type Response } from "express";
import {
  initiatePayment,
  verifyPayment,
  getPaymentStatus,
} from "./payment.service.js";
import {
  initiatePaymentSchema,
  verifyPaymentSchema,
  getPaymentStatusSchema,
} from "./payment.validation.js";

const paymentsRouter = Router();

/**
 * POST /api/payments/initiate
 * Initiate payment for a slot
 * Body: { patientId, slotId, amount, transactionId? }
 */
paymentsRouter.post(
  "/initiate",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = initiatePaymentSchema.parse(req.body);
      const result = await initiatePayment(
        validated.patientId,
        validated.slotId,
        validated.amount,
        validated.transactionId,
      );
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  },
);

/**
 * POST /api/payments/verify
 * Verify payment completion from SSLCommerz callback
 * Body: { paymentId, sslczStatus, transactionId? }
 */
paymentsRouter.post(
  "/verify",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = verifyPaymentSchema.parse(req.body);
      const result = await verifyPayment(
        validated.paymentId,
        validated.sslczStatus,
        validated.transactionId,
      );
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  },
);

/**
 * GET /api/payments/status/:paymentId
 * Get payment status
 */
paymentsRouter.get(
  "/status/:paymentId",
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const validated = getPaymentStatusSchema.parse({
        paymentId: req.params.paymentId,
      });
      const result = await getPaymentStatus(validated.paymentId);
      res.json({ success: true, data: result });
    } catch (error: unknown) {
      next(error);
    }
  },
);

export default paymentsRouter;