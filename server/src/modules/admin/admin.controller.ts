import type { Request, Response } from "express";
import { AppError } from "../../utils/AppError.js";
import { idParamSchema } from "../../utils/validation.js";
import {
  approveDoctorApplication,
  changeUserRole,
  getApplicationDocuments,
  listApplications,
  listUsers,
  reactivateUser,
  rejectDoctorApplication,
  suspendUser,
} from "./admin.service.js";
import {
  getAdminRevenueSummary,
  getAdminTopSpecialties,
  listAdminTransactions,
} from "../appointments/appointment.service.js";
import {
  adminAppointmentsQuerySchema,
  adminTransactionsQuerySchema,
} from "../appointments/appointment.validation.js";
import {
  adminDoctorIdParamSchema,
  changeUserRoleSchema,
  listApplicationsQuerySchema,
  listUsersQuerySchema,
  rejectApplicationSchema,
} from "./admin.validation.js";

export const getApplications = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = listApplicationsQuerySchema.parse(req.query);
  const data = await listApplications(query);

  res.status(200).json({
    success: true,
    data,
    message: "Doctor applications retrieved",
  });
};

export const getDocuments = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = adminDoctorIdParamSchema.parse(req.params);
  const data = await getApplicationDocuments(id);

  res.status(200).json({
    success: true,
    data,
    message: "Doctor application documents retrieved",
  });
};

export const approveApplication = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = adminDoctorIdParamSchema.parse(req.params);
  const profile = await approveDoctorApplication(id);

  res.status(200).json({
    success: true,
    data: profile,
    message: "Doctor application approved",
  });
};

export const rejectApplication = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = adminDoctorIdParamSchema.parse(req.params);
  const { reason } = rejectApplicationSchema.parse(req.body);
  const profile = await rejectDoctorApplication(id, reason);

  res.status(200).json({
    success: true,
    data: profile,
    message: "Doctor application rejected",
  });
};

export const getUsers = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = listUsersQuerySchema.parse(req.query);
  const data = await listUsers(query);

  res.status(200).json({
    success: true,
    data,
    message: "Users retrieved",
  });
};

export const updateUserRole = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const { role } = changeUserRoleSchema.parse(req.body);
  if (!req.user) {
    throw new AppError("Authentication required", 401);
  }
  const user = await changeUserRole(id, role, req.user.id);

  res.status(200).json({
    success: true,
    data: user,
    message: "User role updated",
  });
};

export const suspendUserHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const user = await suspendUser(id);

  res.status(200).json({
    success: true,
    data: user,
    message: "User suspended",
  });
};

export const reactivateUserHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const { id } = idParamSchema.parse(req.params);
  const user = await reactivateUser(id);

  res.status(200).json({
    success: true,
    data: user,
    message: "User reactivated",
  });
};

export const getTopSpecialtyHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = adminAppointmentsQuerySchema.parse(req.query);
  const data = await getAdminTopSpecialties(query);

  res.status(200).json({
    success: true,
    data,
    message: "Top specialties retrieved",
  });
};

export const getAdminRevenueHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = adminTransactionsQuerySchema.parse(req.query);
  const [data, summary] = await Promise.all([
    listAdminTransactions(query),
    getAdminRevenueSummary(query),
  ]);

  res.status(200).json({
    success: true,
    data: {
      transactions: data.transactions,
      totalRevenue: summary.totalRevenue,
      totalTransactions: data.pagination.total,
      paidTransactions: summary.paidTransactions,
    },
    message: "Admin revenue retrieved",
  });
};
