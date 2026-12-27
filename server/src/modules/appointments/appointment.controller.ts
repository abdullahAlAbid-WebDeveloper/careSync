import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { idParamSchema } from "../../utils/validation.js";
import {
  cancelAdminAppointment,
  listAdminBookings,
  listAdminTransactions,
  listDoctorQueue,
  listMyAppointments,
  refundPaymentTransaction,
  updateDoctorQueueEntry,
} from "./appointment.service.js";
import { createBookingPayment } from "../payments/payment.service.js";
import {
  adminAppointmentsQuerySchema,
  adminTransactionsQuerySchema,
  createAppointmentSchema,
  listMyAppointmentsQuerySchema,
  updateDoctorQueueEntrySchema,
} from "./appointment.validation.js";

const requireUserId = (req: Request): string => {
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  return req.user.id;
};

export const createAppointmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const input = createAppointmentSchema.parse(req.body);
  const appointment = await createBookingPayment(requireUserId(req), input);

  res.status(201).json({
    success: true,
    data: appointment,
    message: "Booking created. Complete payment to confirm your appointment.",
  });
};

export const getMyAppointmentsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = listMyAppointmentsQuerySchema.parse(req.query);
  const data = await listMyAppointments(requireUserId(req), query);

  res.status(200).json({
    success: true,
    data,
    message: "Appointments retrieved",
  });
};

export const getDoctorQueueHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const data = await listDoctorQueue(requireUserId(req));

  res.status(200).json({
    success: true,
    data,
    message: "Patient queue retrieved",
  });
};

export const updateDoctorQueueEntryHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const input = updateDoctorQueueEntrySchema.parse(req.body);
  const data = await updateDoctorQueueEntry(requireUserId(req), id, input);

  res.status(200).json({
    success: true,
    data,
    message: "Patient queue entry updated",
  });
};

export const getAdminBookingsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = adminAppointmentsQuerySchema.parse(req.query);
  const data = await listAdminBookings(query);

  res.status(200).json({
    success: true,
    data,
    message: "Bookings retrieved",
  });
};

export const cancelAdminBookingHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const data = await cancelAdminAppointment(id);

  res.status(200).json({
    success: true,
    data,
    message: "Booking cancelled",
  });
};

export const getAdminTransactionsHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = adminTransactionsQuerySchema.parse(req.query);
  const data = await listAdminTransactions(query);

  res.status(200).json({
    success: true,
    data,
    message: "Transactions retrieved",
  });
};

export const refundAppointmentHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const result = await refundPaymentTransaction(id);

  res.status(200).json({
    success: true,
    data: result,
    message: "Transaction refunded",
  });
};
