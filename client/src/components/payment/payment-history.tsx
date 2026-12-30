"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  Clock,
  CreditCard,
  Download,
  FileText,
  RefreshCw,
  Search,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  apiFetch,
  downloadPaymentReceipt,
  getApiErrorMessage,
  type PatientPayment,
} from "@/lib/api-client";
import { API_ROUTES } from "@/lib/api-routes";

interface PaymentsResponse {
  payments?: PatientPayment[];
  pagination?: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    skip: number;
  };
}

interface PaymentsData {
  payments: PatientPayment[];
  total: number;
}

type StatusFilter =
  | "all"
  | "paid"
  | "pending"
  | "failed"
  | "cancelled"
  | "refunded";

const PAGE_SIZE = 8;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "cancelled", label: "Cancelled" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const STATUS_LABELS: Record<PatientPayment["status"], string> = {
  paid: "Paid",
  pending: "Pending",
  failed: "Failed",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

const STATUS_BADGE_STYLES: Record<PatientPayment["status"], string> = {
  paid: "bg-teal-50 text-teal-700",
  pending: "bg-amber-50 text-amber-700",
  failed: "bg-red-50 text-red-700",
  cancelled: "bg-slate-100 text-slate-600",
  refunded: "bg-sky-50 text-sky-700",
};

const STATUS_ICON_STYLES: Record<PatientPayment["status"], string> = {
  paid: "bg-teal-50 text-teal-600",
  pending: "bg-amber-50 text-amber-600",
  failed: "bg-red-50 text-red-600",
  cancelled: "bg-slate-100 text-slate-500",
  refunded: "bg-sky-50 text-sky-600",
};

function formatAmount(amount: number, currency = "BDT"): string {
  return `${currency} ${new Intl.NumberFormat("en-BD").format(amount)}`;
}

function formatDateTime(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function shortId(value: string): string {
  if (!value) return "—";
  return `#${value.slice(-8).toUpperCase()}`;
}

const PAYMENTS_PAGE_LIMIT = 50;

async function fetchPayments(): Promise<PaymentsData> {
  const payments: PatientPayment[] = [];
  let skip = 0;
  let total = 0;

  for (;;) {
    const data = await apiFetch<PaymentsResponse | undefined>(
      `${API_ROUTES.patient.base}${API_ROUTES.patient.payments}?skip=${skip}&limit=${PAYMENTS_PAGE_LIMIT}`,
    );

    const pagePayments = data?.payments ?? [];
    payments.push(...pagePayments);
    total = data?.pagination?.total ?? payments.length;
    skip += pagePayments.length;

    if (pagePayments.length === 0 || skip >= total) {
      break;
    }
  }

  return { payments, total };
}

function LoadingState() {
  return (
    <div className="space-y-6" aria-busy="true" aria-live="polite">
      <div className="flex items-start gap-3">
        <div className="h-11 w-11 animate-pulse rounded-xl bg-slate-200" />
        <div className="space-y-2">
          <div className="h-7 w-52 animate-pulse rounded-md bg-slate-200" />
          <div className="h-4 w-72 max-w-full animate-pulse rounded-md bg-slate-100" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((item) => (
          <div
            key={item}
            className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white"
          />
        ))}
      </div>

      <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 sm:p-6">
        {[0, 1, 2, 3].map((item) => (
          <div key={item} className="flex items-center gap-4">
            <div className="h-10 w-10 animate-pulse rounded-lg bg-slate-100" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
              <div className="h-3 w-56 max-w-full animate-pulse rounded bg-slate-100" />
            </div>
            <div className="h-4 w-24 animate-pulse rounded bg-slate-100" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default function PaymentHistory() {
  const [payments, setPayments] = useState<PatientPayment[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    fetchPayments()
      .then((data) => {
        if (cancelled) return;
        setPayments(data.payments);
        setTotal(data.total);
        setError(null);
      })
      .catch((caughtError: unknown) => {
        if (cancelled) return;
        const message = getApiErrorMessage(
          caughtError,
          "Failed to load payment history.",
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

  function handleRetry() {
    setLoading(true);
    setError(null);
    setReloadKey((key) => key + 1);
  }

  async function handleDownloadReceipt(payment: PatientPayment) {
    setDownloadingId(payment.id);
    try {
      await downloadPaymentReceipt(payment.id);
      toast.success("Receipt downloaded.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to download the receipt."),
      );
    } finally {
      setDownloadingId(null);
    }
  }

  const summary = useMemo(() => {
    let totalPaid = 0;
    let pendingAmount = 0;
    let paidCount = 0;
    let pendingCount = 0;

    for (const payment of payments) {
      if (payment.status === "paid") {
        totalPaid += payment.amount;
        paidCount += 1;
      } else if (payment.status === "pending") {
        pendingAmount += payment.amount;
        pendingCount += 1;
      }
    }

    return { totalPaid, pendingAmount, paidCount, pendingCount };
  }, [payments]);

  const filteredPayments = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return payments.filter((payment) => {
      if (statusFilter !== "all" && payment.status !== statusFilter) {
        return false;
      }

      if (!normalizedQuery) return true;

      return (
        payment.id.toLowerCase().includes(normalizedQuery) ||
        payment.appointmentId.toLowerCase().includes(normalizedQuery) ||
        payment.transactionId.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [payments, statusFilter, query]);

  const totalPages = Math.max(1, Math.ceil(filteredPayments.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * PAGE_SIZE;
  const visiblePayments = filteredPayments.slice(
    pageStart,
    pageStart + PAGE_SIZE,
  );
  const hasActiveFilters = statusFilter !== "all" || query.trim().length > 0;

  function clearFilters() {
    setStatusFilter("all");
    setQuery("");
    setPage(1);
  }

  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return (
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Payment History
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View your consultation payments, check status and access
              receipts.
            </p>
          </div>
        </div>

        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-5 text-sm text-red-700"
        >
          <p className="font-medium">Could not load payment history</p>
          <p className="mt-1 text-red-600">{error}</p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="mt-4 border-red-200 bg-white text-red-700 hover:bg-red-100"
            onClick={handleRetry}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Try again
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Wallet className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Payment History
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              View your consultation payments, check status and access
              receipts.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={handleRetry}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-500">Total Paid</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <CircleCheck className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {formatAmount(summary.totalPaid)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary.paidCount}{" "}
            {summary.paidCount === 1 ? "payment" : "payments"} completed
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-500">Pending Amount</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {formatAmount(summary.pendingAmount)}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            {summary.pendingCount}{" "}
            {summary.pendingCount === 1 ? "payment" : "payments"} awaiting
            confirmation
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-slate-500">Transactions</p>
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
              <CreditCard className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
            {total}
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Total payment records on your account
          </p>
        </div>
      </div>

      <section
        aria-labelledby="payments-list-heading"
        className="rounded-xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h2
              id="payments-list-heading"
              className="text-base font-semibold text-slate-900"
            >
              Transactions
            </h2>
            <p className="mt-0.5 text-sm text-slate-500">
              {filteredPayments.length}{" "}
              {filteredPayments.length === 1 ? "payment" : "payments"} found
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setPage(1);
                }}
                placeholder="Search ID or transaction..."
                aria-label="Search payments"
                className="h-9 w-full pl-9 sm:w-64"
              />
            </div>

            <div
              className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-1"
              role="group"
              aria-label="Filter payments by status"
            >
              {STATUS_FILTERS.map((filter) => {
                const isActive = statusFilter === filter.value;
                return (
                  <button
                    key={filter.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      setStatusFilter(filter.value);
                      setPage(1);
                    }}
                    className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                      isActive
                        ? "bg-white text-teal-700 shadow-sm"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {filter.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {payments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-teal-50 text-teal-600">
              <FileText className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              No payments yet
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              When you pay for a consultation, your payment records and
              receipts will appear here.
            </p>
          </div>
        ) : visiblePayments.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-4 py-14 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-full bg-slate-100 text-slate-500">
              <Search className="h-6 w-6" aria-hidden="true" />
            </span>
            <h3 className="mt-4 text-base font-semibold text-slate-900">
              No matching payments
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-500">
              Try a different search or clear the status filter.
            </p>
            {hasActiveFilters && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={clearFilters}
              >
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs uppercase tracking-wide text-slate-400">
                    <th scope="col" className="px-5 py-3 font-medium">
                      Transaction
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Appointment
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-5 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-5 py-3 text-right font-medium">
                      Receipt
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visiblePayments.map((payment) => (
                    <tr
                      key={payment.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${
                              STATUS_ICON_STYLES[payment.status]
                            }`}
                          >
                            <CreditCard
                              className="h-4 w-4"
                              aria-hidden="true"
                            />
                          </span>
                          <div>
                            <span
                              className="block font-mono text-xs font-medium text-slate-700"
                              title={payment.id}
                            >
                              {shortId(payment.id)}
                            </span>
                            <span
                              className="block max-w-44 truncate font-mono text-[11px] text-slate-400"
                              title={payment.transactionId}
                            >
                              {payment.transactionId}
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className="font-mono text-xs text-slate-500"
                          title={payment.appointmentId}
                        >
                          {shortId(payment.appointmentId)}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        {formatDateTime(payment.paidAt ?? payment.createdAt)}
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                            STATUS_BADGE_STYLES[payment.status]
                          }`}
                        >
                          {payment.status === "paid" ? (
                            <CircleCheck
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          {STATUS_LABELS[payment.status]}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-900">
                        {formatAmount(payment.amount, payment.currency)}
                      </td>
                      <td className="px-5 py-4 text-right">
                        {payment.status === "paid" ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-8"
                            disabled={downloadingId === payment.id}
                            onClick={() => void handleDownloadReceipt(payment)}
                            aria-label={`Download receipt for payment ${shortId(payment.id)}`}
                          >
                            <Download
                              className="mr-1.5 h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            {downloadingId === payment.id
                              ? "Preparing..."
                              : "Receipt"}
                          </Button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            Not available
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-slate-100 md:hidden">
              {visiblePayments.map((payment) => (
                <div key={payment.id} className="p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={`flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg ${
                          STATUS_ICON_STYLES[payment.status]
                        }`}
                      >
                        <CreditCard className="h-4 w-4" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p
                          className="truncate font-mono text-xs font-medium text-slate-700"
                          title={payment.id}
                        >
                          {shortId(payment.id)}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateTime(payment.paidAt ?? payment.createdAt)}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`inline-flex flex-shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
                        STATUS_BADGE_STYLES[payment.status]
                      }`}
                    >
                      {STATUS_LABELS[payment.status]}
                    </span>
                  </div>

                  <div className="mt-3 flex items-end justify-between gap-3 rounded-lg bg-slate-50 px-3 py-2.5">
                    <div>
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">
                        Appointment
                      </p>
                      <p
                        className="mt-0.5 font-mono text-xs text-slate-600"
                        title={payment.appointmentId}
                      >
                        {shortId(payment.appointmentId)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-[11px] uppercase tracking-wide text-slate-400">
                        Amount
                      </p>
                      <p className="mt-0.5 font-semibold text-slate-900">
                        {formatAmount(payment.amount, payment.currency)}
                      </p>
                    </div>
                  </div>

                  {payment.status === "paid" && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-3 h-8"
                      disabled={downloadingId === payment.id}
                      onClick={() => void handleDownloadReceipt(payment)}
                    >
                      <Download
                        className="mr-1.5 h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                      {downloadingId === payment.id
                        ? "Preparing receipt..."
                        : "Download receipt"}
                    </Button>
                  )}
                </div>
              ))}
            </div>

            <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-200 px-4 py-3 text-xs text-slate-500 sm:flex-row sm:px-5">
              <p>
                Showing{" "}
                <span className="font-medium text-slate-700">
                  {pageStart + 1}–{pageStart + visiblePayments.length}
                </span>{" "}
                of{" "}
                <span className="font-medium text-slate-700">
                  {filteredPayments.length}
                </span>{" "}
                {filteredPayments.length === 1 ? "payment" : "payments"}
              </p>

              {totalPages > 1 && (
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((value) => Math.max(1, value - 1))}
                    aria-label="Previous page"
                  >
                    <ChevronLeft className="h-4 w-4" aria-hidden="true" />
                    Previous
                  </Button>
                  <span className="px-1 text-xs font-medium text-slate-600">
                    Page {currentPage} of {totalPages}
                  </span>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 px-2.5"
                    disabled={currentPage >= totalPages}
                    onClick={() =>
                      setPage((value) => Math.min(totalPages, value + 1))
                    }
                    aria-label="Next page"
                  >
                    Next
                    <ChevronRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
