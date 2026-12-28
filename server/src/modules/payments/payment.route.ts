import { Router } from "express";
import { requireAuth, requireRole } from "../auth/auth.middleware.js";
import {
  getPaymentStatusHandler,
  initiatePaymentHandler,
  patientCancelPaymentHandler,
  sslCancelHandler,
  sslFailHandler,
  sslIpnHandler,
  sslSuccessHandler,
} from "./payment.controller.js";

const paymentsRouter = Router();

paymentsRouter.post(
  "/initiate",
  requireAuth,
  requireRole("patient"),
  initiatePaymentHandler,
);

paymentsRouter.get(
  "/status/:paymentId",
  requireAuth,
  getPaymentStatusHandler,
);

// SSLCommerz callbacks are unauthenticated POSTs; every success is verified
// against the SSLCommerz validation API before an appointment is confirmed.
paymentsRouter.post("/success", sslSuccessHandler);
paymentsRouter.post("/fail", sslFailHandler);
paymentsRouter.post("/cancel", sslCancelHandler);
paymentsRouter.post("/ipn", sslIpnHandler);

// Patient-initiated cancellation endpoint
paymentsRouter.post(
  "/patient-cancel",
  requireAuth,
  requireRole("patient"),
  patientCancelPaymentHandler,
);

export default paymentsRouter;
