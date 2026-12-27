import type { Metadata } from "next";

import PaymentResult from "@/components/payment/payment-result";

export const instant = false;

export const metadata: Metadata = {
  title: "Payment Failed — CareSync",
  description: "Your CareSync consultation payment could not be completed.",
};

type PaymentPageProps = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function first(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export default async function PaymentFailPage({
  searchParams,
}: PaymentPageProps) {
  const params = await searchParams;

  return (
    <PaymentResult
      kind="fail"
      paymentId={first(params.paymentId)}
      appointmentId={first(params.appointmentId)}
      reason={first(params.reason)}
    />
  );
}
