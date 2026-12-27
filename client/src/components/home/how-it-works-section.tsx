"use client";

import { Link } from "next/link";
import { Check, Shield, Mobile, Layout } from "lucide-react";

function HowItWorksSection() {
  return (
    <section id="how-it-works" className="py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-8">
            How It Works
          </h2>
          <ol className="space-y-6 text-left text-slate-600">
            <li className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Check className="h-5 w-5 text-teal-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-slate-800">Find a Doctor</p>
                <p className="text-xs text-slate-500">
                  Search by specialty, location, or fee using our search feature.
              </p>
              </div>
            </li>
            <li className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Shield className="h-5 w-5 text-teal-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-slate-800">Book a Slot</p>
                <p className="text-xs text-slate-500">
                  Choose an available time slot and confirm your booking.
              </p>
              </div>
            </li>
            <li className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Mobile className="h-5 w-5 text-teal-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-slate-800">Consultation</p>
                <p className="text-xs text-slate-500">
                  Meet with your doctor online or in-person at the clinic.
              </p>
              </div>
            </li>
            <li className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-50 flex items-center justify-center flex-shrink-0">
                <Layout className="h-5 w-5 text-teal-600" aria-hidden="true" />
              </div>
              <div>
                <p className="font-medium text-slate-800">Receive Care</p>
                <p className="text-xs text-slate-500">
                  Get prescriptions, receipts, and follow-up care all in one place.
              </p>
              </div>
            </li>
          </ol>
        </div>
      </div>
    </section>
  );
}

export default HowItWorksSection;
