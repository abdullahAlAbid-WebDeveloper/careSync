import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import {
  createBookingPayment,
  getPaymentStatus,
  handlePaymentCallback,
  type PaymentCallbackKind,
} from "./payment.service.js";
import {
  initiatePaymentSchema,
  paymentIdParamSchema,
  sslCallbackBodySchema,
} from "./payment.validation.js";

function requireUser(req: Request) {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user;
}

export const initiatePaymentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const input = initiatePaymentSchema.parse(req.body);
  const result = await createBookingPayment(user.id, input);

  res.status(201).json({
    success: true,
    data: result,
    message: "Booking created. Complete payment to confirm your appointment.",
  });
};

export const getPaymentStatusHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const user = requireUser(req);
  const { paymentId } = paymentIdParamSchema.parse(req.params);
  const result = await getPaymentStatus(
    { id: user.id, role: user.role },
    paymentId,
  );

  res.status(200).json({
    success: true,
    data: result,
    message: "Payment status retrieved",
  });
};

function callbackHandler(kind: PaymentCallbackKind) {
  return async (req: Request, res: Response): Promise<void> => {
    const body = sslCallbackBodySchema.parse(req.body);
    const result = await handlePaymentCallback(kind, body);

    if (kind === "ipn") {
      res.status(200).json({
        success: true,
        data: {
          kind: result.kind,
          paymentId: result.paymentId,
          appointmentId: result.appointmentId,
        },
        message: "IPN processed",
      });
      return;
    }

    res.redirect(302, result.redirectUrl);
  };
}

export const sslSuccessHandler = callbackHandler("success");
export const sslFailHandler = callbackHandler("fail");
export const sslCancelHandler = callbackHandler("cancel");
export const sslIpnHandler = callbackHandler("ipn");
