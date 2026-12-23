import {
  CalendarCheck,
  CreditCard,
  Search,
  Video,
} from "lucide-react";

const STEPS = [
  {
    number: "01",
    title: "Find a doctor",
    description:
      "Search by specialty, department, city, or fee. Every listed doctor is verified and approved.",
    icon: Search,
  },
  {
    number: "02",
    title: "Pick a slot",
    description:
      "Choose an online or in-person time that works for you. Your slot is held safely while you pay.",
    icon: CalendarCheck,
  },
  {
    number: "03",
    title: "Instant payment",
    description:
      "Pay securely in BDT through SSLCommerz. The fee is read from the doctor's profile, never from the browser.",
    icon: CreditCard,
  },
  {
    number: "04",
    title: "Get consultation",
    description:
      "Meet your doctor online or at the clinic, then access prescriptions and consultation notes digitally.",
    icon: Video,
  },
];

export function HowItWorksSection() {
  return (
    <section id="how-it-works" className="bg-slate-900 py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-400">
            How it works
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            From search to consultation in four clear steps
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-400 sm:text-base">
            CareSync keeps every step simple, secure, and transparent for
            patients and doctors.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step) => {
            const Icon = step.icon;

            return (
              <div
                key={step.number}
                className="relative rounded-2xl border border-slate-800 bg-slate-800/50 p-6"
              >
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-500/15 text-teal-400">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <span className="text-2xl font-bold text-slate-700">
                    {step.number}
                  </span>
                </div>

                <h3 className="mt-5 text-lg font-bold text-white">
                  {step.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-slate-400">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
