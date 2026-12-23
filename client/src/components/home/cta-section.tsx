import Link from "next/link";
import { ArrowRight, MessageCircle, ShieldAlert } from "lucide-react";

export function CtaSection() {
  return (
    <section className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 to-cyan-600 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-12">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-white/10 blur-2xl"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-[1.2fr_0.8fr]">
            <div>
              <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold">
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Not sure where to start?
              </span>

              <h2 className="mt-4 text-3xl font-bold tracking-tight sm:text-4xl">
                Describe your symptoms to our AI Health Assistant
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-teal-50 sm:text-base">
                Get general triage guidance, a recommended department, and a
                list of real verified doctors from CareSync. It never diagnoses
                or prescribes medicine.
              </p>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/assistant"
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-teal-700 shadow-sm transition-colors hover:bg-teal-50"
                >
                  Ask the assistant
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/#doctors"
                  className="inline-flex items-center gap-2 rounded-xl border border-white/40 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Browse doctors
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-sm">
              <div className="flex items-start gap-3">
                <ShieldAlert
                  className="mt-0.5 h-5 w-5 shrink-0 text-amber-200"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-semibold text-white">
                    Medical emergency?
                  </p>
                  <p className="mt-1 text-xs leading-5 text-teal-50">
                    Do not wait for an online booking. Call{" "}
                    <span className="font-bold text-white">999</span> or go to
                    the nearest emergency department for chest pain, breathing
                    difficulty, stroke signs, heavy bleeding, or thoughts of
                    self-harm.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
