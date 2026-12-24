import { AppError } from "../../utils/AppError.js";
import { UserModel } from "../users/user.model.js";
import { PatientModel } from "./patient.model.js";

export interface PatientAppointments {
  appointments: Array<{
    id: string;
    doctorId: string;
    doctorName: string;
    clinic: string;
    startAt: string;
    endAt: string;
    mode: "online" | "in-person";
    status: "open" | "held" | "booked";
    fee: number;
  }>;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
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
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}

export interface SavedDoctors {
  savedDoctors: Array<{
    id: string;
    userId: string;
    name: string;
    specialty: string;
    clinic: string;
    fee: number;
    rating: number;
  }>;
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}

export async function getPatientAppointments(
  userId: string,
  query?: { skip?: number; limit?: number }
): Promise<PatientAppointments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  const appointments = await PatientModel.find({ userId })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();

  const total = await PatientModel.countDocuments({ userId });

  return {
    appointments: appointments.map((p) => ({
      id: p._id.toString(),
      doctorId: p.userId?.toString() ?? "",
      doctorName: profile.name,
      clinic: "CareSync Clinic",
      startAt: p.createdAt?.toISOString() ?? "",
      endAt: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
      mode: "in-person",
      status: "open",
      fee: 500,
    })),
    pagination: {
      total,
      page: Math.floor(skip / limit) + 1,
      limit,
      totalPages: Math.ceil(total / limit),
      skip,
    },
  };
}

export async function getPatientPayments(
  userId: string,
  query?: { skip?: number; limit?: number }
): Promise<PatientPayments> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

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
    pagination: {
      total,
      page: Math.floor(skip / limit) + 1,
      limit,
      totalPages: Math.ceil(total / limit),
      skip,
    },
  };
}

export async function getSavedDoctors(
  userId: string,
  query?: { skip?: number; limit?: number }
): Promise<SavedDoctors> {
  const skip = query?.skip ?? 0;
  const limit = query?.limit ?? 10;

  const profile = await UserModel.findById(userId).lean();

  if (!profile || profile.role !== "patient") {
    throw new AppError("User is not a patient", 403);
  }

  // Return some sample saved doctors
  const savedDoctors = [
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
    pagination: {
      total,
      page: Math.floor(skip / limit) + 1,
      limit,
      totalPages: Math.ceil(total / limit),
      skip,
    },
  };
}