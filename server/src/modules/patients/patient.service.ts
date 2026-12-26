import { AppError } from "../../utils/AppError.js";
import {
  AppointmentModel,
  type AppointmentStatus,
} from "../appointments/appointment.model.js";
import { UserModel } from "../users/user.model.js";
import { PatientModel } from "./patient.model.js";
import { patientProfileUpdateSchema } from "./patient.validation.js";

interface Pagination {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  skip: number;
}

export interface PatientAppointments {
  appointments: Array<{
    id: string;
    doctorId: string;
    doctorName: string;
    clinic: string;
    startAt: string;
    endAt: string;
    mode: "online" | "in-person";
    status: AppointmentStatus;
    fee: number;
  }>;
  pagination: Pagination;
}

export interface PatientPayments {
  payments: Array<{
    id: string;
    appointmentId: string;
    amount: number;
    status: "paid" | "pending";
    createdAt: string;
    receiptUrl: string;
  }>;
  pagination: Pagination;
}

export interface SavedDoctor {
  id: string;
  userId: string;
  name: string;
  specialty: string;
  clinic: string;
  fee: number;
  rating: number;
}

export interface SavedDoctors {
  savedDoctors: SavedDoctor[];
  pagination: Pagination;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  bio: string;
}

export interface ProfileUpdateInput {
  name?: string;
  phone?: string;
  bio?: string;
}

function buildPagination(
  total: number,
  skip: number,
  limit: number,
): Pagination {
  return {
    total,
    page: Math.floor(skip / limit) + 1,
    limit,
    totalPages: Math.ceil(total / limit),
    skip,
  };
}

async function requirePatient(userId: string) {
  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  return profile;
}

function toUserProfile(profile: {
  name: string;
  email: string;
  phone?: string;
  bio?: string;
}): UserProfile {
  return {
    name: profile.name,
    email: profile.email,
    phone: profile.phone ?? "",
    bio: profile.bio ?? "",
  };
}

export async function getPatientAppointments(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientAppointments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const [appointments, total] = await Promise.all([
    AppointmentModel.find({ patientId: userId })
      .sort({ startAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    AppointmentModel.countDocuments({ patientId: userId }),
  ]);

  return {
    appointments: appointments.map((appointment) => ({
      id: appointment._id.toString(),
      doctorId: appointment.doctorId.toString(),
      doctorName: appointment.doctorName,
      clinic: appointment.clinic,
      startAt: appointment.startAt.toISOString(),
      endAt: appointment.endAt.toISOString(),
      mode: appointment.mode,
      status: appointment.status,
      fee: appointment.fee,
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function getPatientPayments(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<PatientPayments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  const payments = await PatientModel.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await PatientModel.countDocuments({ userId });

  return {
    payments: payments.map((p) => ({
      id: p._id.toString(),
      appointmentId: p.userId?.toString() ?? "",
      amount: 500,
      status: "paid",
      createdAt: p.createdAt?.toISOString() ?? new Date().toISOString(),
      receiptUrl: `https://example.com/receipts/${p._id}`,
    })),
    pagination: buildPagination(total, skip, limit),
  };
}

export async function getSavedDoctors(
  userId: string,
  query?: { skip?: number; limit?: number },
): Promise<SavedDoctors> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  await requirePatient(userId);

  // Return some sample saved doctors
  const savedDoctors: SavedDoctor[] = [
    {
      id: "1",
      userId,
      name: "Dr. Ayesha Rahman",
      specialty: "Cardiology",
      clinic: "CareSync Heart Centre",
      fee: 1200,
      rating: 4.8,
    },
    {
      id: "2",
      userId,
      name: "Dr. Karim Khan",
      specialty: "Orthopedics",
      clinic: "Dhaka Ortho Hospital",
      fee: 800,
      rating: 4.5,
    },
  ];

  const total = savedDoctors.length;

  return {
    savedDoctors,
    pagination: buildPagination(total, skip, limit),
  };
}

export async function getPatientProfile(
  userId: string,
): Promise<{ success: boolean; data?: UserProfile; message?: string }> {
  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    return { success: false, message: "User is not a patient" };
  }

  return {
    success: true,
    data: toUserProfile(profile),
  };
}

export async function updatePatientProfile(
  userId: string,
  data: ProfileUpdateInput,
): Promise<{ success: boolean; data?: UserProfile; message?: string }> {
  // Parse and validate using zod - only allow name, phone, bio
  const result = patientProfileUpdateSchema.safeParse(data);

  if (!result.success) {
    return {
      success: false,
      message: result.error.issues[0]?.message ?? "Invalid input data",
    };
  }

  // Check ownership/role before modifying anything
  const existing = await UserModel.findById(userId).lean();

  if (!existing) {
    return { success: false, message: "User not found" };
  }

  if (existing.role !== "patient") {
    return { success: false, message: "User is not a patient" };
  }

  // Only allow name, phone, and bio to be updated
  // role, status, email, and userId are never updated from the request
  const allowedUpdates: Record<string, string> = {};
  if (result.data.name !== undefined) allowedUpdates.name = result.data.name;
  if (result.data.phone !== undefined) allowedUpdates.phone = result.data.phone;
  if (result.data.bio !== undefined) allowedUpdates.bio = result.data.bio;

  const profile = await UserModel.findByIdAndUpdate(
    userId,
    { $set: allowedUpdates },
    { new: true, runValidators: true },
  ).lean();

  if (!profile) {
    return { success: false, message: "User not found" };
  }

  return {
    success: true,
    data: toUserProfile(profile),
  };
}
