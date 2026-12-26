"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Chart } from "react-chartjs-2";
import { useParams } from "next/navigation";

import {
  fetchDoctorAnalytics,
  type AnalyticsData,
  type MonthlyTrend,
} from "@/lib/api-client";

const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Confirmed",
  in_progress: "In Progress",
  completed: "Completed",
  cancelled: "Cancelled",
};

function statusColor(status: keyof typeof STATUS_LABELS): string {
  switch (status) {
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "confirmed":
      return "bg-blue-100 text-blue-800";
    case "in_progress":
      return "bg-teal-100 text-teal-800";
    case "completed":
      return "bg-green-100 text-green-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
    default:
      return "bg-slate-100 text-slate-700";
  }
}

export default function DoctorAnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchDoctorAnalytics()
      .then((data) => {
        if (!cancelled) {
          setAnalytics(data);
          setLoading(false);
        }
      })
      .catch((caughtError: unknown) => {
        if (!cancelled) {
          const message =
            caughtError instanceof Error
              ? caughtError.message
              : "Failed to load analytics.";
          setError(message);
          toast.error(message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  if (loading && !analytics) {
    return (
      <div className="min-h-screen p-6">
        <div className="animate-pulse rounded-md bg-slate-100 h-64 mx-auto my-8" />
        <h2 className="text-xl text-slate-600 text-center mb-4">Loading Analytics</h2>
        <p className="text-slate-500 text-center">Loading your analytics data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen p-6">
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => window.location.reload()}
          >
            Try Again
          </Button>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="min-h-screen p-6">
        <p className="text-slate-500 text-center">No analytics data available.</p>
        <Link
          href="/dashboard/doctor/patient-queue"
          className="mt-4 inline-block text-teal-600 underline"
        >
          Visit Patient Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-6">
      <h1 className="text-3xl font-bold text-slate-800 mb-6">
        Doctor Analytics
      </h1>

      {/* Key Metrics Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card className="p-4">
          <div className="text-2xl font-bold text-slate-600">{analytics?.totalAppointments}</div>
          <div className="text-sm text-slate-500">Total Appointments</div>
        </Card>
        <Card className="p-4">
          <div className="text-2xl font-bold text-slate-600">{analytics?.totalRevenue} BDT</div>
          <div className="text-sm text-slate-500">Total Revenue</div>
        </Card>
        <Card className="p-4">
          <div className="text-2xl font-bold text-slate-600">
            {analytics?.prescriptionRate}%
          </div>
          <div className="text-sm text-slate-500">Prescription Rate</div>
        </Card>
        <Card className="p-4">
          <div className="text-2xl font-bold text-slate-600">15 min</div>
          <div className="text-sm text-slate-500">Avg. Consultation</div>
        </Card>
      </div>

      {/* Appointments by Status */}
      <Card className="mb-8">
        <h2 className="text-xl font-medium text-slate-700 mb-4">
          Appointments by Status
        </h2>
        <Table>
          <thead>
            <tr>
              <th className="text-left text-sm font-medium text-slate-600">Status</th>
              <th className="text-left text-sm font-medium text-slate-600">Count</th>
              <th className="text-left text-sm font-medium text-slate-600">Percentage</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(analytics?.appointmentsByStatus || {}).map(
              ([status, count]) => (
                <tr key={status}>
                  <td>
                    <span className={`inline-flex rounded-full px-2 py-1 text-xs font-medium ${statusColor(status as keyof typeof statusColor)}`}>
                      {STATUS_LABELS[status as keyof typeof STATUS_LABELS]}
                    </span>
                  </td>
                  <td className="font-medium text-slate-700">{count}</td>
                  <td>
                    {analytics?.totalAppointments > 0
                      ? `${((count / analytics.totalAppointments) * 100).toFixed(1)}%`
                      : "N/A"}
                  </td>
                </tr>
              ),
            )}
          </tbody>
        </Table>
      </Card>

      {/* Monthly Trends Chart */}
      <Card>
        <h2 className="text-xl font-medium text-slate-700 mb-4">
          Monthly Appointment Trends
        </h2>
        <Chart
          data={{
            labels: analytics?.monthlyTrends?.map((t) => t.month) || [],
            datasets: [
              {
                label: "Appointments",
                data: analytics?.monthlyTrends?.map((t) => t.appointments) || [],
                backgroundColor: "rgba(59, 130, 246, 0.2)",
                borderColor: "rgb(59, 130, 246)",
                borderWidth: 1,
              },
              {
                label: "Revenue (BDT)",
                yAxisID: "y1",
                data: analytics?.monthlyTrends?.map((t) => t.revenue) || [],
                backgroundColor: "rgba(239, 68, 68, 0.2)",
                borderColor: "rgb(239, 68, 68)",
                borderWidth: 1,
                type: "line",
              },
            ],
          }}
          options={{
            responsive: true,
            scales: {
              y: {
                title: {
                  display: true,
                  text: "Appointments",
                },
              },
              y1: {
                type: "linear",
                display: true,
                position: "right",
                title: {
                  display: true,
                  text: "Revenue (BDT)",
                },
                grid: {
                  drawOnChartArea: false,
                },
              },
            },
          }}
        />
      </Card>

      {/* Detailed Statistics Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-8">
        <Card>
          <h3 className="text-lg font-medium text-slate-700 mb-3">
            Appointment Status Breakdown
          </h3>
          <Table>
            <thead>
              <tr>
                <th className="text-left text-xs text-slate-500">Status</th>
                <th className="text-left text-xs text-slate-500">Count</th>
              </tr>
            </thead>
            <tbody>
              {Object.entries(analytics?.appointmentsByStatus || {}).map(
                ([status, count]) => (
                  <tr key={status}>
                    <td className="font-medium text-slate-600">
                      {STATUS_LABELS[status as keyof typeof STATUS_LABELS]}
                    </td>
                    <td className="text-slate-500">{count}</td>
                  </tr>
                ),
              )}
            </tbody>
          </Table>
        </Card>

        <Card>
          <h3 className="text-lg font-medium text-slate-700 mb-3">
            Revenue Overview
          </h3>
          <dl className="grid grid-cols-2 gap-2 text-sm">
            <div>
              <dt className="text-slate-500">Total Revenue</dt>
              <dd className="font-bold text-slate-700">{analytics?.totalRevenue} BDT</dd>
            </div>
            <div>
              <dt className="text-slate-500">Average per Appointment</dt>
              <dd className="font-bold text-slate-700">
                {(
                  analytics?.totalRevenue / analytics?.totalAppointments
                ).toFixed(0)} BDT</dd>
            </div>
          </dl>
        </Card>
      </div>

      {/* Recent Trend Months */}
      <Card className="mt-8">
        <h2 className="text-xl font-medium text-slate-700 mb-3">
          Recent Performance
        </h2>
        <p className="text-slate-500 mb-4">
          Last {analytics?.monthlyTrends?.length || 0} months showing appointment trends
        </p>
        <Table>
          <thead>
            <tr>
              <th className="text-left text-xs text-slate-500">Month</th>
              <th className="text-left text-xs text-slate-500">Appointments</th>
              <th className="text-left text-xs text-slate-500">Revenue</th>
            </tr>
          </thead>
          <tbody>
            {(
              analytics?.monthlyTrends?.slice(-6) || // Last 6 months
              []
            ).map((trend) => (
              <tr key={`${trend.year}-${trend.month}`}>
                <td className="font-medium text-slate-600">
                  {new Date(`2024-${trend.month}-01`)
                    .toLocaleString("en-US", { month: "short" })} {trend.year}
                </td>
                <td className="text-slate-500">{trend.appointments}</td>
                <td className="text-slate-500">{trend.revenue} BDT</td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>
    </div>
  );
}