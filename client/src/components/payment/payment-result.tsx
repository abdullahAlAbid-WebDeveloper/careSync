"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
  Clock,
  Download,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  downloadPaymentReceipt,
  fetchPaymentStatus,
  getApiErrorMessage,
  type Payment,
} from "@/lib/api-client";

type PaymentResultKind = "success" | "fail" | "cancel";

interface PaymentResultProps {
  kind: PaymentResultKind;
  paymentId: string | null;
  appointmentId: string | null;
  reason: string | null;
}

const POLL_INTERVAL_MS = 2000;
const MAX_POLL_ATTEMPTS = 8;

function formatAmount(amount: number, currency: string): string {
  return `${currency} ${new Intl.NumberFormat("en-BD").format(amount)}`;
}

function failureMessage(kind: PaymentResultKind, reason: string | null): string {
  if (kind === "cancel") {
    return "The payment was cancelled before completion. No charge was made and your slot hold was released.";
  }

  switch (reason) {
    case "validation-mismatch":
      return "We could not verify this payment with the payment gateway. Please contact support if the amount was deducted.";
    case "appointment-expired":
      return "Your slot hold expired before the payment was confirmed. The slot has been released — please book again.";
    case "slot-not-held":
      return "This slot is no longer held for you. It may have expired or been booked by another patient.";
    case "validation-unavailable":
      return "The payment gateway could not be reached to verify your payment. Please check your payment history shortly.";
    default:
      return "The payment was not completed and your appointment has not been confirmed. Any slot hold was released.";
  }
}

export default function PaymentResult({
  kind,
  paymentId,
  appointmentId,
  reason,
}: PaymentResultProps) {
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(kind === "success" && Boolean(paymentId));
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [downloading, setDownloading] = useState(false);

  const loadStatus = useCallback(async () => {
    if (!paymentId) return;

    try {
      const data = await fetchPaymentStatus(paymentId);
      setPayment(data.payment);
      setError(null);
    } catch (caughtError: unknown) {
      setError(
        getApiErrorMessage(
          caughtError,
          "Could not check the payment status right now.",
        ),
      );
    }
  }, [paymentId]);

  useEffect(() => {
    if (kind !== "success" || !paymentId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    async function poll(nextAttempt: number) {
      try {
        const data = await fetchPaymentStatus(paymentId as string);
        if (cancelled) return;
        setPayment(data.payment);
        setError(null);
        setLoading(false);
        setAttempts(nextAttempt);

        const finalStatus =
          data.payment.status === "paid" ||
          data.payment.status === "failed" ||
          data.payment.status === "cancelled" ||
          data.payment.status === "refunded";

        if (!finalStatus && nextAttempt < MAX_POLL_ATTEMPTS) {
          timer = setTimeout(() => void poll(nextAttempt + 1), POLL_INTERVAL_MS);
        }
      } catch (caughtError: unknown) {
        if (cancelled) return;
        setLoading(false);
        setAttempts(nextAttempt);
        setError(
          getApiErrorMessage(
            caughtError,
            "Could not check the payment status right now.",
          ),
        );
      }
    }

    void poll(1);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [kind, paymentId]);

  async function handleDownloadReceipt() {
    if (!paymentId) return;
    setDownloading(true);
    try {
      await downloadPaymentReceipt(paymentId);
      toast.success("Receipt downloaded.");
    } catch (caughtError: unknown) {
      toast.error(
        getApiErrorMessage(caughtError, "Failed to download the receipt."),
      );
    } finally {
      setDownloading(false);
    }
  }

  if (kind === "success") {
    if (!paymentId) {
      return (
        <ResultShell
          tone="warning"
          icon={<CircleAlert className="h-7 w-7" aria-hidden="true" />}
          title="Payment result unavailable"
          description={
            reason
              ? failureMessage("fail", reason)
              : "We could not find the payment reference for this callback. Please check your payment history."
          }
          appointmentId={appointmentId}
        />
      );
    }

    if (loading) {
      return (
        <ResultShell
          tone="info"
          icon={<RefreshCw className="h-7 w-7 animate-spin" aria-hidden="true" />}
          title="Confirming your payment"
          description="Please wait while we confirm your payment with SSLCommerz."
          appointmentId={appointmentId}
        />
      );
    }

    if (error && !payment) {
      return (
        <ResultShell
          tone="danger"
          icon={<CircleAlert className="h-7 w-7" aria-hidden="true" />}
          title="Could not confirm payment status"
          description={error}
          appointmentId={appointmentId}
          onRetry={() => {
            setLoading(true);
            void loadStatus().finally(() => setLoading(false));
          }}
        />
      );
    }

    if (payment?.status === "paid") {
      return (
        <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
          <div className="rounded-2xl border border-teal-200 bg-white p-8 text-center shadow-sm">
            <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-teal-50 text-teal-600">
              <CircleCheck className="h-8 w-8" aria-hidden="true" />
            </span>
            <h1 className="mt-4 text-2xl font-bold text-slate-900">
              Payment successful
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              Your appointment is confirmed. A receipt is available in your
              payment history.
            </p>
            <dl className="mx-auto mt-6 max-w-sm space-y-2 rounded-xl bg-slate-50 p-4 text-left text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Amount paid</dt>
                <dd className="font-semibold text-slate-900">
                  {formatAmount(payment.amount, payment.currency)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-slate-500">Transaction ID</dt>
                <dd
                  className="truncate font-mono text-xs text-slate-700"
                  title={payment.transactionId}
                >
                  {payment.transactionId}
                </dd>
              </div>
              {payment.paidAt && (
                <div className="flex justify-between gap-3">
                  <dt className="text-slate-500">Paid at</dt>
                  <dd className="text-slate-700">
                    {new Date(payment.paidAt).toLocaleString()}
                  </dd>
                </div>
              )}
            </dl>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
              <Link
                href="/dashboard/patient/appointments"
                className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
              >
                <CalendarDays className="h-4 w-4" aria-hidden="true" />
                View my appointments
              </Link>
              <Button
                type="button"
                variant="outline"
                onClick={() => void handleDownloadReceipt()}
                disabled={downloading}
              >
                <Download className="h-4 w-4" aria-hidden="true" />
                {downloading ? "Preparing..." : "Download receipt"}
              </Button>
            </div>
          </div>
        </div>
      );
    }

    if (
      payment?.status === "failed" ||
      payment?.status === "cancelled" ||
      payment?.status === "refunded"
    ) {
      return (
        <ResultShell
          tone="danger"
          icon={<XCircle className="h-7 w-7" aria-hidden="true" />}
          title="Payment not completed"
          description={failureMessage(
            payment.status === "cancelled" ? "cancel" : "fail",
            reason,
          )}
          appointmentId={appointmentId}
        />
      );
    }

    return (
      <ResultShell
        tone="warning"
        icon={<Clock className="h-7 w-7" aria-hidden="true" />}
        title="Payment still confirming"
        description={
          attempts >= MAX_POLL_ATTEMPTS
            ? "SSLCommerz has not confirmed this payment yet. If money was deducted, the confirmation may arrive shortly — check your payment history."
            : "We are waiting for final confirmation from SSLCommerz. This can take a few moments."
        }
        appointmentId={appointmentId}
        onRetry={() => {
          setLoading(true);
          setAttempts(0);
          void loadStatus().finally(() => setLoading(false));
        }}
      />
    );
  }

  return (
    <ResultShell
      tone={kind === "cancel" ? "warning" : "danger"}
      icon={
        kind === "cancel" ? (
          <CircleAlert className="h-7 w-7" aria-hidden="true" />
        ) : (
          <XCircle className="h-7 w-7" aria-hidden="true" />
        )
      }
      title={kind === "cancel" ? "Payment cancelled" : "Payment failed"}
      description={failureMessage(kind, reason)}
      appointmentId={appointmentId}
    />
  );
}

function ResultShell({
  tone,
  icon,
  title,
  description,
  appointmentId,
  onRetry,
}: {
  tone: "info" | "warning" | "danger";
  icon: React.ReactNode;
  title: string;
  description: string;
  appointmentId: string | null;
  onRetry?: () => void;
}) {
  const toneStyles = {
    info: {
      card: "border-slate-200",
      icon: "bg-sky-50 text-sky-600",
      title: "text-slate-900",
    },
    warning: {
      card: "border-amber-200",
      icon: "bg-amber-50 text-amber-600",
      title: "text-slate-900",
    },
    danger: {
      card: "border-red-200",
      icon: "bg-red-50 text-red-600",
      title: "text-red-900",
    },
  }[tone];

  return (
    <div className="mx-auto max-w-xl px-4 py-16 sm:px-6">
      <div
        className={`rounded-2xl border bg-white p-8 text-center shadow-sm ${toneStyles.card}`}
      >
        <span
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full ${toneStyles.icon}`}
        >
          {icon}
        </span>
        <h1 className={`mt-4 text-2xl font-bold ${toneStyles.title}`}>
          {title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{description}</p>
        {appointmentId && (
          <p className="mt-3 font-mono text-xs text-slate-400">
            Appointment #{appointmentId.slice(-8).toUpperCase()}
          </p>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
          {onRetry && (
            <Button type="button" variant="outline" onClick={onRetry}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Check again
            </Button>
          )}
          <Link
            href="/dashboard/patient/appointments"
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
          >
            <CalendarDays className="h-4 w-4" aria-hidden="true" />
            My appointments
          </Link>
          <Link
            href="/#doctors"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Find a doctor
          </Link>
        </div>
      </div>
    </div>
  );
}
