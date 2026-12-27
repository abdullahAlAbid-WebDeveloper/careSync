"use client";

import { Link } from "next/link";
import { Info, Mail, Globe, Clock } from "lucide-react";

function AboutSection() {
  return (
    <section id="about" className="py-20 bg-slate-50">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-slate-900">
              About CareSync
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-slate-600">
              CareSync is a telehealth platform designed to connect patients with
              verified doctors for convenient online and in-person consultations.
            </p>
          </div>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <Info className="h-5 w-5 text-teal-600" aria-hidden="true" />
              <span className="text-sm text-slate-500">
                Founded with the mission to make healthcare accessible to everyone.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Globe className="h-5 w-5 text-teal-600" aria-hidden="true" />
              <span className="text-sm text-slate-500">
                Serving patients across Bangladesh with verified specialists.
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Clock className="h-5 w-5 text-teal-600" aria-hidden="true" />
              <span className="text-sm text-slate-500">
                Streamlined appointment booking with SSLCommerz payment integration.
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default AboutSection;
