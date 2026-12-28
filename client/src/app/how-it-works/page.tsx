"use client";

import { useState } from "react";

export default function HowItWorksPage() {
  const [step, setStep] = useState(1);

  const steps = [
    {
      title: "Search for a Doctor",
      description: "Browse through our verified database of doctors by specialty, location, or name. Filter by rating, fees, and experience.",
    },
    {
      title: "Book an Appointment",
      description: "Select a convenient time slot and book your appointment online. Choose between video consultation or in-person visit.",
    },
    {
      title: "Consultation",
      description: "Meet your doctor online or in-person. Receive diagnosis, treatment plan, and digital prescriptions.",
    },
    {
      title: "Follow-up",
      description: "Receive digital prescriptions, schedule follow-ups, and access your medical records securely.",
    },
  ];

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-6xl mx-auto px-4">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            How It Works
          </h1>
          <p className="text-slate-600 text-lg">
            Getting care is simple with CareSync. Here&apos;s our four-step process.
          </p>
        </header>

        <section className="mb-12">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <div
                key={i}
                className={`p-6 rounded-lg border transition-all duration-300 ${
                  step === i + 1
                    ? "bg-teal-100 border-teal-500"
                    : "bg-white border-slate-200 hover:bg-slate-50 hover:border-teal-200"
                }`}
                onClick={() => setStep(i + 1)}
                role="button"
                tabIndex={0}
                aria-label={`Step ${i + 1}: ${s.title}`}
              >
                <div
                  className={`h-12 w-12 rounded-lg flex items-center justify-center mb-4 ${
                    step === i + 1 ? "bg-teal-100" : "bg-slate-100"
                  }`}
                >
                  {i < 4 ? (
                    <i
                      className={
                        step === i + 1
                          ? "text-teal-600"
                          : "text-slate-400"
                      }>
                        {["1", "2", "3", "4"][i]}
                      </i>
                  ) : (
                    <svg
                      className="w-6 h-6"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7z" />
                      <path d="M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H11a2 2 0 0 1-2-2V5z" />
                      <path d="M17 3a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-5a2 2 0 0 1-2-2V7z" />
                    </svg>
                  )}
                </div>
                <h3 className="text-xl font-medium text-slate-900 mb-2">
                  {s.title}
                </h3>
                <p className="text-slate-500 text-sm">
                  {s.description}
                </p>
              </div>
            ))}
          </div>
        </section>

        <footer className="pt-8 border-t border-slate-200/50">
          <p className="text-slate-500 text-center">
            Ready to start your healthcare journey? <a href="/assistant" className="text-teal-600 hover:underline">Book an appointment</a> today.
          </p>
        </footer>
      </div>
    </div>
  );
}