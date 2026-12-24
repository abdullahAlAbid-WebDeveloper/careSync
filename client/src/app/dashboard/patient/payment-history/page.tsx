import PaymentHistory from "@/components/payment/payment-history";

export const metadata = {
  title: "Payment History — CareSync",
  description: "View consultation payments, status and receipts on CareSync.",
};

export default function PaymentHistoryPage() {
  return <PaymentHistory />;
}
