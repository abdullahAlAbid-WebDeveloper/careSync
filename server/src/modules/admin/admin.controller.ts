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
  listAdminBookings,
  listAdminTransactions,
} from "../appointments/appointment.service.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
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
  const data = await listAdminBookings(query);

  // Group by doctor specialty and calculate revenue
  // We need to look up the doctor's specialty from the doctor model
  const specialtyRevenue = new Map<string, { revenue: number; count: number }>();

  for (const booking of data.bookings) {
    // Look up the doctor's specialty for accurate grouping
    const doctor = await DoctorProfileModel.findOne({
      userId: booking.doctorId,
    })
      .select("specialty")
      .lean();
    const specialty = doctor?.specialty || booking.clinic || "General";
    const amount = booking.fee;

    const existing = specialtyRevenue.get(specialty) ?? {
      revenue: 0,
      count: 0,
    };
    specialtyRevenue.set(specialty, {
      revenue: existing.revenue + amount,
      count: existing.count + 1,
    });
  }

  const sortedSpecialties = Array.from(specialtyRevenue.entries())
    .sort((a, b) => b[1].revenue - a[1].revenue)
    .slice(0, 5);

  res.status(200).json({
    success: true,
    data: {
      topSpecialties: sortedSpecialties.map(([specialty, stats]) => ({
        specialty,
        revenue: stats.revenue,
        bookings: stats.count,
      })),
      totalRevenue: Array.from(specialtyRevenue.values()).reduce(
        (sum, s) => sum + s.revenue,
        0,
      ),
    },
    message: "Top specialties retrieved",
  });
};

export const getAdminRevenueHandler = async (
  req: Request,
  res: Response,
): Promise<void> => {
  const query = adminTransactionsQuerySchema.parse(req.query);
  const data = await listAdminTransactions(query);

  const totalRevenue = data.transactions.reduce(
    (sum, tx) => sum + tx.amount,
    0,
  );

  res.status(200).json({
    success: true,
    data: {
      transactions: data.transactions,
      totalRevenue,
      totalTransactions: data.pagination.total,
    },
    message: "Admin revenue retrieved",
  });
};
