import { z } from "zod";
import { ROLES } from "../../types/auth.js";
import { objectIdSchema, queryInteger } from "../../utils/validation.js";
import { VERIFICATION_STATUSES } from "../doctors/doctor.model.js";

export const listApplicationsQuerySchema = z.object({
  status: z.enum(VERIFICATION_STATUSES).optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 20, min: 1, max: 100 }),
});

export const listUsersQuerySchema = z.object({
  search: z.string().trim().min(1).max(150).optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 20, min: 1, max: 100 }),
});

export const listAdminBookingsQuerySchema = z.object({
  search: z.string().trim().min(1).max(150).optional(),
  status: z.string().trim().optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 20, min: 1, max: 100 }),
});

export const listAdminTransactionsQuerySchema = z.object({
  search: z.string().trim().min(1).max(150).optional(),
  skip: queryInteger({ defaultValue: 0, min: 0 }),
  limit: queryInteger({ defaultValue: 20, min: 1, max: 100 }),
});

export const rejectApplicationSchema = z.object({
  reason: z.string().trim().min(3, "Reason is required").max(500),
});

export const changeUserRoleSchema = z.object({
  role: z.enum(ROLES),
});

export const adminDoctorIdParamSchema = z.object({
  id: objectIdSchema,
});

export type ListApplicationsQuery = z.infer<
  typeof listApplicationsQuerySchema
>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;
