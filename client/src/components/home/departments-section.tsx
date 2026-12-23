import Link from "next/link";
import {
  ArrowRight,
  Baby,
  Bone,
  Brain,
  HeartPulse,
  Sparkles,
  Stethoscope,
} from "lucide-react";

const DEPARTMENTS = [
  {
    name: "Cardiology",
    description:
      "Heart health, blood pressure, and long-term cardiac care with specialist follow-up.",
    icon: HeartPulse,
    color: "bg-rose-50 text-rose-600",
  },
  {
    name: "Neurology",
    description:
      "Migraine, headaches, seizures, numbness, and other nervous system concerns.",
    icon: Brain,
    color: "bg-violet-50 text-violet-600",
  },
  {
    name: "Pediatrics",
    description:
      "Child health, growth, fever, vaccination advice, and newborn care.",
    icon: Baby,
    color: "bg-sky-50 text-sky-600",
  },
  {
    name: "Dermatology",
    description:
      "Skin rashes, acne, allergies, hair loss, and chronic skin conditions.",
    icon: Sparkles,
    color: "bg-amber-50 text-amber-600",
  },
  {
    name: "Orthopedics",
    description:
      "Bone and joint pain, back pain, sports injuries, and rehabilitation.",
    icon: Bone,
    color: "bg-emerald-50 text-emerald-600",
  },
  {
    name: "General Medicine",
    description:
      "Everyday illness, diabetes, infections, and preventive health checks.",
    icon: Stethoscope,
    color: "bg-teal-50 text-teal-600",
  },
];

export function DepartmentsSection() {
  return (
    <section id="departments" className="bg-white py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
            Clinics &amp; departments
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Care for every stage of life
          </h2>
          <p className="mt-3 text-sm leading-6 text-slate-600 sm:text-base">
            Choose a department to filter our verified specialists. Each card
            adds a department parameter to the URL and takes you straight to the
            matching doctors.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {DEPARTMENTS.map((department) => {
            const Icon = department.icon;

            return (
              <Link
                key={department.name}
                href={`/?department=${encodeURIComponent(department.name)}#doctors`}
                className="group flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition-all hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl ${department.color}`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>

                <h3 className="mt-4 text-lg font-bold text-slate-900">
                  {department.name}
                </h3>
                <p className="mt-2 flex-1 text-sm leading-6 text-slate-600">
                  {department.description}
                </p>

                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-teal-700">
                  Browse doctors
                  <ArrowRight
                    className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </section>
  );
}
