import type { Metadata } from "next";

import PaymentResult from "@/components/payment/payment-result";

export const instant = false;

export const metadata: Metadata = {
  title: "Payment Cancelled — CareSync",
  description: "Your CareSync consultation payment was cancelled.",
};

type PaymentPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function PaymentCancelPage({
  searchParams,
}: PaymentPageProps) {
  const params = await searchParams;

  return (
    <PaymentResult
      kind="cancel"
      paymentId={first(params.paymentId)}
      appointmentId={first(params.appointmentId)}
      reason={first(params.reason)}
    />
  );
}
