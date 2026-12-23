import {
  Building2,
  Clock,
  CreditCard,
  ShieldCheck,
} from "lucide-react";

const METRICS = [
  {
    value: "6",
    label: "Specialist departments",
    icon: Building2,
  },
  {
    value: "100%",
    label: "Admin-verified doctor profiles",
    icon: ShieldCheck,
  },
  {
    value: "15 min",
    label: "Slot hold while you complete payment",
    icon: Clock,
  },
  {
    value: "SSLCommerz",
    label: "Secure payment gateway in BDT",
    icon: CreditCard,
  },
];

export function TrustMetrics() {
  return (
    <section className="border-y border-slate-100 bg-white py-12">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {METRICS.map((metric) => {
            const Icon = metric.icon;

            return (
              <div
                key={metric.label}
                className="flex items-start gap-4 rounded-2xl bg-slate-50 p-5"
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-teal-100 text-teal-700">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-xl font-bold text-slate-900">
                    {metric.value}
                  </p>
                  <p className="mt-1 text-sm leading-5 text-slate-600">
                    {metric.label}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
