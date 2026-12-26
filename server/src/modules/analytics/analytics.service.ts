import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import { AnalyticsModel, type AnalyticsSummary } from "./analytics.model.js";
import { AppointmentModel } from "../appointments/appointment.model.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import { formatDhakaDateTime } from "../../utils/datetime.js";

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

export interface AnalyticsData {
  totalAppointments: number;
  appointmentsByStatus: Record<string, number>;
  totalRevenue: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
}

async function getDoctorProfile(userId: string): Promise<Types.ObjectId> {
  const profile = await DoctorProfileModel.findOne({ userId }).select("_id").lean();
  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }
  return profile._id;
}

export async function getDoctorAnalytics(
  userId: string
): Promise<AnalyticsData> {
  const doctorId = await getDoctorProfile(userId);
  const now = new Date();
  const startOfYear = new Date(now.getFullYear(), 0, 1);

  // Get all appointments for this doctor
  const appointments = await AppointmentModel.find({
    doctorId,
  })
    .sort({ startAt: 1 })
    .lean<AppointmentDocument[]>();

  // Calculate status counts
  const appointmentsByStatus: Record<string, number> = {
    pending: 0,
    confirmed: 0,
    in_progress: 0,
    completed: 0,
    cancelled: 0,
  };

  let totalRevenue = 0;
  let prescriptionsCount = 0;

  // Calculate monthly trends
  const monthlyMap = new Map<string, { appointments: number; revenue: number }>();

  appointments.forEach((appointment) => {
    const status = appointment.status;
    if (appointmentsByStatus[status] !== undefined) {
      appointmentsByStatus[status] += 1;
    }

    totalRevenue += appointment.fee;

    if (appointment.prescription) {
      prescriptionsCount += 1;
    }

    // Monthly grouping
    const monthKey = `${appointment.startAt.getFullYear()}-${(
      appointment.startAt.getMonth() + 1
    )
      .toString()
      .padStart(2, "0")}`;
    const existing = monthlyMap.get(monthKey) || { appointments: 0, revenue: 0 };
    monthlyMap.set(monthKey, {
      appointments: existing.appointments + 1,
      revenue: existing.revenue + appointment.fee,
    });
  });

  // Build monthly trends sorted by date
  const monthlyTrends: MonthlyTrend[] = [];
  monthlyMap.forEach((value, key) => {
    const [year, month] = key.split("-").map(Number);
    monthlyTrends.push({
      month: formatDhakaDateTime(new Date(`${key}-01`)).slice(0, 5), // "Jan", "Feb" etc
      year,
      appointments: value.appointments,
      revenue: value.revenue,
    });
  });

  // Sort by year and month
  monthlyTrends.sort((a, b) => {
    if (a.year !== b.year) return a.year - b.year;
    return a.month.localeCompare(b.month);
  });

  // Calculate prescription rate
  const prescriptionRate =
    appointments.length > 0 ? (prescriptionsCount / appointments.length) * 100 : 0;

  return {
    totalAppointments: appointments.length,
    appointmentsByStatus,
    totalRevenue,
    monthlyTrends,
    prescriptionRate: Math.round(prescriptionRate * 100) / 100, // 2 decimal places
    averageConsultationDuration: 15, // Default value, could be calculated from appointment data
  };
}

export async function updateDoctorAnalytics(
  userId: string,
  appointmentId: Types.ObjectId
): Promise<AnalyticsSummary> {
  const doctorId = await getDoctorProfile(userId);

  // Find or create analytics record
  let analytics = await AnalyticsModel.findOne({ doctorId });

  if (!analytics) {
    analytics = new AnalyticsModel({ doctorId });
  }

  // Recalculate from appointments
  const appointments = await AppointmentModel.find({
    doctorId,
    _id: appointmentId,
  })
    .lean<AppointmentDocument[]>();

  if (appointments.length > 0) {
    const appointment = appointments[0];
    analytics.totalAppointments += 1;

    const status = appointment.status;
    if (analytics.appointmentsByStatus) {
      analytics.appointmentsByStatus[status] =
        (analytics.appointmentsByStatus[status] || 0) + 1;
    } else {
      analytics.appointmentsByStatus = { [status]: 1 };
    }

    analytics.totalRevenue += appointment.fee || 0;

    if (appointment.prescription) {
      analytics.prescriptionRate =
        (analytics.prescriptionRate || 0) + 1;
    }
  }

  analytics.updatedAt = new Date();
  await analytics.save();

  return analytics;
}