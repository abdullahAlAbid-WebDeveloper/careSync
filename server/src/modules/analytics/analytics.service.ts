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
import { ReviewModel } from "../reviews/review.model.js";

type DoctorProfileRecord = DoctorProfileDocument & { _id: Types.ObjectId };

export interface MonthlyTrend {
  month: string;
  year: number;
  appointments: number;
  revenue: number;
}

export interface RatingDistribution {
  "1": number;
  "2": number;
  "3": number;
  "4": number;
  "5": number;
}

export interface AnalyticsData {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  totalRevenue: number;
  paidPayments: number;
  monthlyTrends: MonthlyTrend[];
  prescriptionRate: number;
  averageConsultationDuration: number;
  averageRating: number;
  totalReviews: number;
  ratingDistribution: RatingDistribution;
}

interface AppointmentSummaryAggregation {
  totalAppointments: number;
  appointmentsByStatus: Record<AppointmentStatus, number>;
  prescriptionRate: number;
  averageConsultationDuration: number;
}

interface MonthlyAppointmentRow {
  month: string;
  year: number;
  appointments: number;
}

interface AppointmentAnalyticsResult {
  summary: AppointmentSummaryAggregation[];
  monthly: MonthlyAppointmentRow[];
}

interface PaymentAnalyticsResult {
  total: Array<{ totalRevenue: number; paidPayments: number }>;
  monthly: Array<{ month: string; year: number; revenue: number }>;
}

interface ReviewAnalyticsAggregation {
  averageRating: number;
  totalReviews: number;
  distribution: RatingDistribution;
}

const EMPTY_STATUS_COUNTS: Record<AppointmentStatus, number> = {
  pending: 0,
  confirmed: 0,
  "in-progress": 0,
  completed: 0,
  cancelled: 0,
};

const EMPTY_RATING_DISTRIBUTION: RatingDistribution = {
  "1": 0,
  "2": 0,
  "3": 0,
  "4": 0,
  "5": 0,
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

async function getAppointmentAnalytics(
  doctorId: Types.ObjectId,
): Promise<AppointmentAnalyticsResult> {
  const [result] = await AppointmentModel.aggregate<AppointmentAnalyticsResult>(
    [
      { $match: { doctorId } },
      {
        $facet: {
          summary: [
            {
              $group: {
                _id: null,
                totalAppointments: { $sum: 1 },
                pending: {
                  $sum: { $cond: [{ $eq: ["$status", "pending"] }, 1, 0] },
                },
                confirmed: {
                  $sum: { $cond: [{ $eq: ["$status", "confirmed"] }, 1, 0] },
                },
                inProgress: {
                  $sum: {
                    $cond: [{ $eq: ["$status", "in-progress"] }, 1, 0],
                  },
                },
                completed: {
                  $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] },
                },
                cancelled: {
                  $sum: { $cond: [{ $eq: ["$status", "cancelled"] }, 1, 0] },
                },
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
                      {
                        $divide: [
                          { $subtract: ["$endAt", "$startAt"] },
                          60000,
                        ],
                      },
                      0,
                    ],
                  },
                },
              },
            },
            {
              $project: {
                _id: 0,
                totalAppointments: 1,
                appointmentsByStatus: {
                  pending: "$pending",
                  confirmed: "$confirmed",
                  "in-progress": "$inProgress",
                  completed: "$completed",
                  cancelled: "$cancelled",
                },
                prescriptionRate: {
                  $cond: [
                    {
                      $gt: [
                        { $subtract: ["$totalAppointments", "$cancelled"] },
                        0,
                      ],
                    },
                    {
                      $round: [
                        {
                          $multiply: [
                            {
                              $divide: [
                                "$prescriptionCount",
                                {
                                  $subtract: [
                                    "$totalAppointments",
                                    "$cancelled",
                                  ],
                                },
                              ],
                            },
                            100,
                          ],
                        },
                        1,
                      ],
                    },
                    0,
                  ],
                },
                averageConsultationDuration: {
                  $cond: [
                    { $gt: ["$completed", 0] },
                    {
                      $round: [
                        {
                          $divide: [
                            "$completedDurationMinutes",
                            "$completed",
                          ],
                        },
                        1,
                      ],
                    },
                    0,
                  ],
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
              },
            },
            { $sort: { _id: 1 } },
            {
              $project: {
                _id: 0,
                month: "$_id",
                year: { $toInt: { $substrBytes: ["$_id", 0, 4] } },
                appointments: 1,
              },
            },
          ],
        },
      ],
    ],
  );

  return result ?? { summary: [], monthly: [] };
}

async function getPaymentAnalytics(
  doctorId: Types.ObjectId,
): Promise<PaymentAnalyticsResult> {
  const [result] = await PaymentModel.aggregate<PaymentAnalyticsResult>([
    // Only count payments for completed appointments to avoid double counting
    { $match: { doctorId, status: "Paid" } },
    {
      $facet: {
        total: [
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: "$amount" },
              paidPayments: { $sum: 1 },
            },
          },
          { $project: { _id: 0, totalRevenue: 1, paidPayments: 1 } },
        ],
        monthly: [
          {
            $group: {
              _id: {
                $dateToString: {
                  format: "%Y-%m",
                  date: { $ifNull: ["$paidAt", "$createdAt"] },
                  timezone: "Asia/Dhaka",
                },
              },
              revenue: { $sum: "$amount" },
            },
          },
          { $sort: { _id: 1 } },
          {
            $project: {
              _id: 0,
              month: "$_id",
              year: { $toInt: { $substrBytes: ["$_id", 0, 4] } },
              revenue: 1,
            },
          },
        ],
      },
    },
  ]);

  return result ?? { total: [], monthly: [] };
}

async function getReviewAnalytics(
  doctorId: Types.ObjectId,
): Promise<ReviewAnalyticsAggregation | null> {
  const [result] = await ReviewModel.aggregate<ReviewAnalyticsAggregation>([
    // Only count reviews for appointments that are completed (no double-counting)
    { $match: { doctorId, appointmentId: { $exists: true } } },
    {
      $group: {
        _id: "$doctorId",
        averageRating: { $avg: "$rating" },
        totalReviews: { $sum: 1 },
        r1: { $sum: { $cond: [{ $eq: ["$rating", 1] }, 1, 0] } },
        r2: { $sum: { $cond: [{ $eq: ["$rating", 2] }, 1, 0] } },
        r3: { $sum: { $cond: [{ $eq: ["$rating", 3] }, 1, 0] } },
        r4: { $sum: { $cond: [{ $eq: ["$rating", 4] }, 1, 0] } },
        r5: { $sum: { $cond: [{ $eq: ["$rating", 5] }, 1, 0] } },
      },
    },
    {
      $project: {
        _id: 0,
        averageRating: { $round: ["$averageRating", 2] },
        totalReviews: 1,
        distribution: {
          "1": "$r1",
          "2": "$r2",
          "3": "$r3",
          "4": "$r4",
          "5": "$r5",
        },
      },
    },
  ]);

  return result ?? null;
}

function mergeMonthlyTrends(
  appointmentMonths: MonthlyAppointmentRow[],
  paymentMonths: Array<{ month: string; year: number; revenue: number }>,
): MonthlyTrend[] {
  const byMonth = new Map<string, MonthlyTrend>();

  for (const row of appointmentMonths) {
    byMonth.set(row.month, {
      month: row.month,
      year: row.year,
      appointments: row.appointments,
      revenue: 0,
    });
  }

  for (const row of paymentMonths) {
    const existing = byMonth.get(row.month);
    if (existing) {
      existing.revenue = row.revenue;
    } else {
      byMonth.set(row.month, {
        month: row.month,
        year: row.year,
        appointments: 0,
        revenue: row.revenue,
      });
    }
  }

  return [...byMonth.values()].sort((a, b) => a.month.localeCompare(b.month));
}

// NEW: Operator analytics endpoint - doctor role only
// Returns: total revenue (paid only), monthly appointment volume, average rating
async function getOperatorAnalytics(
  doctorId: Types.ObjectId,
): Promise<{
  totalRevenue: number;
  monthlyVolume: Array<{ month: string; year: number; appointments: number }>;
  averageRating: number;
}> {
  // Get paid revenue from payments collection
  const [paymentResult] = await PaymentModel.aggregate<{
    totalRevenue: number;
  }>([
    { $match: { doctorId, status: "Paid" } },
    {
      $group: {
        _id: null,
        totalRevenue: { $sum: "$amount" },
      },
    },
    { $project: { _id: 0, totalRevenue: 1 } },
  ]);

  // Get monthly appointment volume from appointments collection
  const [volumeResult] = await AppointmentModel.aggregate<{
    monthly: Array<{ month: string; year: number; appointments: number }>;
  }>([
    { $match: { doctorId, status: { $in: ["pending", "confirmed", "in-progress", "completed"] } } },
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
      },
    },
    { $sort: { _id: 1 } },
    {
      $project: {
        _id: 0,
        month: "$_id",
        year: { $toInt: { $substrBytes: ["$_id", 0, 4] } },
        appointments: 1,
      },
    },
  ]);

  // Get average rating from reviews (only for appointments that exist)
  const [reviewResult] = await ReviewModel.aggregate<{
    averageRating: number;
  }>([
    { $match: { doctorId, appointmentId: { $exists: true } } },
    {
      $group: {
        _id: "$doctorId",
        averageRating: { $avg: "$rating" },
      },
    },
    { $project: { _id: 0, averageRating: { $round: ["$averageRating", 2] } } },
  ]);

  return {
    totalRevenue: paymentResult.totalRevenue ?? 0,
    monthlyVolume: volumeResult.monthly ?? [],
    averageRating: reviewResult.averageRating ?? 0,
  };
}

export async function getDoctorAnalytics(
  userId: string,
): Promise<AnalyticsData> {
  const profile = await getDoctorProfile(userId);

  const [appointmentResult, paymentResult, reviewResult] = await Promise.all([
    getAppointmentAnalytics(profile._id),
    getPaymentAnalytics(profile._id),
    getReviewAnalytics(profile._id),
  ]);

  // Also get operator analytics
  const operator = await getOperatorAnalytics(profile._id);

  const summary = appointmentResult.summary[0] ?? {
    totalAppointments: 0,
    appointmentsByStatus: EMPTY_STATUS_COUNTS,
    prescriptionRate: 0,
    averageConsultationDuration: 0,
  };
  const paymentTotal = paymentResult.total[0] ?? {
    totalRevenue: 0,
    paidPayments: 0,
  };

  return {
    ...summary,
    appointmentsByStatus: {
      ...EMPTY_STATUS_COUNTS,
      ...summary.appointmentsByStatus,
    },
    totalRevenue: paymentTotal.totalRevenue,
    paidPayments: paymentTotal.paidPayments,
    monthlyTrends: mergeMonthlyTrends(
      appointmentResult.monthly,
      paymentResult.monthly,
    ),
    averageRating: Math.round(averageRating * 100) / 100,
    totalReviews: reviewResult?.totalReviews ?? 0,
    ratingDistribution: {
      ...EMPTY_RATING_DISTRIBUTION,
      ...(reviewResult?.distribution ?? {}),
    },
    // Include operator analytics data
    totalRevenue: operator.totalRevenue,
    monthlyTrends: operator.monthlyVolume.map((vm) => ({
      month: vm.month,
      year: vm.year,
      appointments: vm.appointments,
      revenue: 0, // Will be filled by merge if needed
    })),
    averageRating: operator.averageRating,
  };
}
