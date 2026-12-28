import { Types } from "mongoose";
import { AppError } from "../../utils/AppError.js";
import {
  AppointmentModel,
  type AppointmentStatus,
} from "../appointments/appointment.model.js";
import {
  DoctorProfileModel,
  type DoctorProfileDocument,
} from "../doctors/doctor.model.js";
import { PaymentModel } from "../payments/payment.model.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

export interface AnalyticsData {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  totalRevenue: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
  averageRating: number;
  paymentCollection: number;
  refundedAmount: number;
}

interface AnalyticsSummaryAggregation {
  totalAppointments: number;
  pending: number;
  confirmed: number;
  inProgress: number;
  completed: number;
  cancelled: number;
  paymentCollection: number;
  refundedAmount: number;
  prescriptionCount: number;
  completedDurationMinutes: number;
}

interface AnalyticsAggregationResult {
  summary: AnalyticsSummaryAggregation[];
  monthly: MonthlyTrend[];
}

const EMPTY_SUMMARY: AnalyticsSummaryAggregation = {
  totalAppointments: 0,
  pending: 0,
  confirmed: 0,
  inProgress: 0,
  completed: 0,
  cancelled: 0,
  paymentCollection: 0,
  refundedAmount: 0,
  prescriptionCount: 0,
  completedDurationMinutes: 0,
};

async function getDoctorProfile(userId: string): Promise<DoctorProfileRecord> {
  const profile = await DoctorProfileModel.findOne({ userId }).lean<
    DoctorProfileRecord | null
  >();

  if (!profile) {
    throw new AppError("Doctor profile not found", 404);
  }

  return profile;
}

// Total of one appointment's payments that have the given status.
function sumPayments(status: "Paid" | "Refunded") {
  return {
    $sum: {
      $map: {
        input: {
          $filter: {
            input: "$payments",
            as: "payment",
            cond: { $eq: ["$$payment.status", status] },
          },
        },
        as: "payment",
        in: "$$payment.amount",
      },
    },
  };
}

function countStatus(status: AppointmentStatus) {
  return { $sum: { $cond: [{ $eq: ["$status", status] }, 1, 0] } };
}

function roundOne(value: number): number {
  return Math.round(value * 10) / 10;
}

export async function getDoctorAnalytics(
  userId: string,
): Promise<AnalyticsData> {
  const profile = await getDoctorProfile(userId);

  const [result] = await AppointmentModel.aggregate<AnalyticsAggregationResult>([
    { $match: { doctorId: profile._id } },
    {
      $lookup: {
        from: PaymentModel.collection.name,
        localField: "_id",
        foreignField: "appointmentId",
        as: "payments",
      },
    },
    {
      $addFields: {
        paidAmount: sumPayments("Paid"),
        refundAmount: sumPayments("Refunded"),
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              totalAppointments: { $sum: 1 },
              pending: countStatus("pending"),
              confirmed: countStatus("confirmed"),
              inProgress: countStatus("in-progress"),
              completed: countStatus("completed"),
              cancelled: countStatus("cancelled"),
              paymentCollection: { $sum: "$paidAmount" },
              refundedAmount: { $sum: "$refundAmount" },
              prescriptionCount: {
                $sum: {
                  $cond: [
                    { $ne: [{ $ifNull: ["$prescription", ""] }, ""] },
                    1,
                    0,
                  ],
                },
              },
              completedDurationMinutes: {
                $sum: {
                  $cond: [
                    { $eq: ["$status", "completed"] },
                    { $divide: [{ $subtract: ["$endAt", "$startAt"] }, 60000] },
                    0,
                  ],
                },
              },
            },
          },
        ],
        monthly: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m",
                  date: "$startAt",
                  timezone: "Asia/Dhaka",
                },
              },
              appointments: { $sum: 1 },
              revenue: { $sum: "$paidAmount" },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              month: "$_id",
              year: { $toInt: { $substrBytes: ["$_id", 0, 4] } },
              appointments: 1,
              revenue: 1,
            },
          },
        ],
      },
    },
  ]);

  const summary = result?.summary[0] ?? EMPTY_SUMMARY;
  const activeAppointments = summary.totalAppointments - summary.cancelled;

  return {
    totalAppointments: summary.totalAppointments,
    appointmentsByStatus: {
      pending: summary.pending,
      confirmed: summary.confirmed,
      "in-progress": summary.inProgress,
      completed: summary.completed,
      cancelled: summary.cancelled,
    },
    totalRevenue: summary.paymentCollection,
    monthlyTrends: result?.monthly ?? [],
    prescriptionRate:
      activeAppointments > 0
        ? roundOne((summary.prescriptionCount / activeAppointments) * 100)
        : 0,
    averageConsultationDuration:
      summary.completed > 0
        ? roundOne(summary.completedDurationMinutes / summary.completed)
        : 0,
    averageRating: Math.round((profile.rating ?? 0) * 100) / 100,
    paymentCollection: summary.paymentCollection,
    refundedAmount: summary.refundedAmount,
  };
}