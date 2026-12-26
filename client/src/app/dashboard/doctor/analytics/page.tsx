"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  fetchDoctorAnalytics,
  getApiErrorMessage,
  type AnalyticsData,
  type AppointmentStatus,
} from "@/lib/api-client";

const STATUS_ORDER: AppointmentStatus[] = [
  "pending",
  "confirmed",
  "in-progress",
  "completed",
  "cancelled",
];

function formatLabel(value: string): string {
  return value.replace(/(^|-)([a-z])/g, (_, separator: string, letter: string) => {
    return separator + letter.toUpperCase();
  });
}

function statusClass(status: AppointmentStatus): string {
  switch (status) {
    case "pending":
      return "bg-amber-100 text-amber-800";
    case "confirmed":
      return "bg-blue-100 text-blue-800";
    case "in-progress":
      return "bg-teal-100 text-teal-800";
    case "completed":
      return "bg-green-100 text-green-800";
    case "cancelled":
      return "bg-red-100 text-red-800";
  }
}

function formatMonth(month: string, year: number): string {
  const monthIndex = Number(month.slice(5, 7)) - 1;
  if (Number.isNaN(monthIndex) || monthIndex < 0 || monthIndex > 11) {
    return month;
  }

  return new Date(Date.UTC(year, monthIndex, 1)).toLocaleDateString("en-GB", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatBdt(value: number): string {
  return `${value.toLocaleString("en-US")} BDT`;
}

export default function DoctorAnalyticsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;

    fetchDoctorAnalytics()
      .then((data) => {
        if (!cancelled) {
          setAnalytics(data);
        }
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load analytics.",
        );
        setError(message);
        toast.error(message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  function refresh() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  if (loading && analytics === null) {
    return (
      <div className="space-y-4 pt-6" aria-busy="true" aria-live="polite">
        <h2 className="text-xl font-medium text-slate-600">
          Analytics &amp; Earnings
        </h2>
        <p className="text-sm text-slate-500">Loading analytics...</p>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
          {[0, 1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-24 animate-pulse rounded-xl bg-slate-100"
            />
          ))}
        </div>
        <div className="h-64 animate-pulse rounded-xl bg-slate-100" />
      </div>
    );
  }

  if (error && analytics === null) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Analytics &amp; Earnings
        </h2>
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={refresh}
          >
            Try again
          </Button>
        </div>
      </div>
    );
  }

  if (!analytics) {
    return (
      <div className="pt-6">
        <h2 className="mb-4 text-xl font-medium text-slate-600">
          Analytics &amp; Earnings
        </h2>
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          No analytics data available yet.
        </div>
      </div>
    );
  }

  const trends = analytics.monthlyTrends.slice(-6);
  const maxAppointments = Math.max(
    1,
    ...trends.map((trend) => trend.appointments),
  );
  const maxRevenue = Math.max(1, ...trends.map((trend) => trend.revenue));
  const paidAppointments =
    analytics.appointmentsByStatus.confirmed +
    analytics.appointmentsByStatus["in-progress"] +
    analytics.appointmentsByStatus.completed;
  const averagePerPaidAppointment =
    paidAppointments > 0 ? analytics.totalRevenue / paidAppointments : 0;

  return (
    <div className="pt-6">
      <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-medium text-slate-600">
          Analytics &amp; Earnings
        </h2>
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={loading}
          onClick={refresh}
        >
          {loading ? "Refreshing..." : "Refresh"}
        </Button>
      </div>
      <p className="mb-4 text-sm text-slate-500">
        Earnings, appointment volume and patient feedback for your practice.
      </p>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {analytics.totalAppointments === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          <p>No appointments yet, so there is no analytics to show.</p>
          <Link
            href="/dashboard/doctor/schedule"
            className="mt-2 inline-block font-medium text-teal-700 underline"
          >
            Manage your schedule and slots
          </Link>
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <Card className="p-4">
              <p className="text-2xl font-bold text-slate-800">
                {analytics.totalAppointments}
              </p>
              <p className="text-sm text-slate-500">Total Appointments</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-slate-800">
                {formatBdt(analytics.totalRevenue)}
              </p>
              <p className="text-sm text-slate-500">Paid Revenue</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-slate-800">
                {analytics.prescriptionRate}%
              </p>
              <p className="text-sm text-slate-500">Prescription Rate</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-slate-800">
                {analytics.averageConsultationDuration > 0
                  ? `${analytics.averageConsultationDuration} min`
                  : "N/A"}
              </p>
              <p className="text-sm text-slate-500">Avg. Consultation</p>
            </Card>
            <Card className="p-4">
              <p className="text-2xl font-bold text-slate-800">
                {analytics.averageRating > 0
                  ? `${analytics.averageRating.toFixed(1)} / 5`
                  : "No ratings yet"}
              </p>
              <p className="text-sm text-slate-500">Patient Rating</p>
            </Card>
          </div>

          <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card className="p-5">
              <h3 className="text-lg font-medium text-slate-700">
                Appointments by Status
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Share of all {analytics.totalAppointments} appointments.
              </p>
              <ul className="mt-4 space-y-4">
                {STATUS_ORDER.map((status) => {
                  const count = analytics.appointmentsByStatus[status] ?? 0;
                  const percentage =
                    analytics.totalAppointments > 0
                      ? (count / analytics.totalAppointments) * 100
                      : 0;

                  return (
                    <li key={status}>
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusClass(
                            status,
                          )}`}
                        >
                          {formatLabel(status)}
                        </span>
                        <span className="text-slate-600">
                          {count} ({percentage.toFixed(1)}%)
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full bg-teal-600"
                          style={{ width: `${percentage}%` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
            </Card>

            <Card className="p-5">
              <h3 className="text-lg font-medium text-slate-700">
                Revenue Overview
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Paid appointments only (confirmed, in-progress and completed).
              </p>
              <dl className="mt-4 space-y-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Total revenue</dt>
                  <dd className="font-semibold text-slate-800">
                    {formatBdt(analytics.totalRevenue)}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Paid appointments</dt>
                  <dd className="font-semibold text-slate-800">
                    {paidAppointments}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">
                    Average per paid appointment
                  </dt>
                  <dd className="font-semibold text-slate-800">
                    {paidAppointments > 0
                      ? formatBdt(Math.round(averagePerPaidAppointment))
                      : "N/A"}
                  </dd>
                </div>
              </dl>
            </Card>
          </div>

          <Card className="mt-6 p-5">
            <h3 className="text-lg font-medium text-slate-700">
              Monthly Appointment Trends
            </h3>
            <p className="mt-1 text-sm text-slate-500">
              Last {trends.length} active month{trends.length === 1 ? "" : "s"}
              , grouped in Asia/Dhaka time.
            </p>
            {trends.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">
                No monthly trend data available.
              </p>
            ) : (
              <>
                <div className="mt-5 flex items-center gap-4 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-blue-500" />
                    Appointments
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="h-2.5 w-2.5 rounded-sm bg-teal-600" />
                    Revenue (BDT)
                  </span>
                </div>
                <div className="mt-3 overflow-x-auto">
                  <div className="flex min-w-[32rem] items-end gap-4 border-b border-slate-200 pb-2 pt-4">
                    {trends.map((trend) => {
                      const appointmentHeight =
                        (trend.appointments / maxAppointments) * 100;
                      const revenueHeight =
                        (trend.revenue / maxRevenue) * 100;

                      return (
                        <div
                          key={trend.month}
                          className="flex flex-1 flex-col items-center gap-2"
                          aria-label={`${formatMonth(
                            trend.month,
                            trend.year,
                          )}: ${trend.appointments} appointments, ${trend.revenue} BDT revenue`}
                        >
                          <div className="flex h-40 w-full items-end justify-center gap-1.5">
                            <div
                              className="w-4 rounded-t-sm bg-blue-500 sm:w-5"
                              style={{
                                height: `${Math.max(
                                  appointmentHeight,
                                  trend.appointments > 0 ? 3 : 0,
                                )}%`,
                              }}
                              title={`${trend.appointments} appointments`}
                            />
                            <div
                              className="w-4 rounded-t-sm bg-teal-600 sm:w-5"
                              style={{
                                height: `${Math.max(
                                  revenueHeight,
                                  trend.revenue > 0 ? 3 : 0,
                                )}%`,
                              }}
                              title={`${formatBdt(trend.revenue)}`}
                            />
                          </div>
                          <span className="text-center text-xs font-medium text-slate-500">
                            {formatMonth(trend.month, trend.year)}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-5 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-3 font-medium">Month</th>
                        <th className="py-2 pr-3 font-medium">Appointments</th>
                        <th className="py-2 font-medium">Revenue</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {trends.map((trend) => (
                        <tr key={trend.month}>
                          <td className="py-2 pr-3 font-medium text-slate-700">
                            {formatMonth(trend.month, trend.year)}
                          </td>
                          <td className="py-2 pr-3 text-slate-600">
                            {trend.appointments}
                          </td>
                          <td className="py-2 text-slate-600">
                            {formatBdt(trend.revenue)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
