import Link from "next/link";
import {
  BadgeCheck,
  Building2,
  ClipboardCheck,
  Compass,
  HeartHandshake,
  ShieldCheck,
  Stethoscope,
  Target,
  Users,
} from "lucide-react";

const ADVISORS = [
  {
    name: "Prof. Dr. Rehana Karim",
    role: "Clinical Advisor, Cardiology",
    detail:
      "Professor of Cardiology with 22 years of experience in interventional care and remote follow-up programmes.",
  },
  {
    name: "Dr. Mahmudul Hasan",
    role: "Advisor, Neurology",
    detail:
      "Consultant neurologist focused on stroke prevention, epilepsy care, and tele-neurology protocols.",
  },
  {
    name: "Dr. Farzana Islam",
    role: "Advisor, Pediatrics",
    detail:
      "Pediatric consultant leading child vaccination counselling and online newborn follow-up guidance.",
  },
  {
    name: "Nafisa Rahman, RN",
    role: "Nursing & Patient Safety Advisor",
    detail:
      "Registered nurse and quality lead for triage escalation and patient safety standards.",
  },
];

const PARTNER_CENTERS = [
  {
    name: "Dhanmondi Medical Centre",
    location: "Road 9, Dhanmondi, Dhaka",
    services: "Cardiology, General Medicine, Diagnostics",
  },
  {
    name: "Uttara Specialists Clinic",
    location: "Sector 7, Uttara, Dhaka",
    services: "Neurology, Orthopedics, Physiotherapy",
  },
  {
    name: "Chattogram Care Hospital",
    location: "GEC Circle, Chattogram",
    services: "Pediatrics, Dermatology, Emergency Support",
  },
  {
    name: "Sylhet Green Clinic",
    location: "Zindabazar, Sylhet",
    services: "General Medicine, Diabetes Care, Lab Services",
  },
];

const CLINICAL_STANDARDS = [
  {
    title: "Verified specialist credentials",
    detail:
      "Every doctor submits a BMDC registration number and license document. Profiles stay hidden from booking until an admin reviews and approves them.",
  },
  {
    title: "Structured appointment records",
    detail:
      "Symptoms, attendance, consultation notes, and prescriptions are recorded against each appointment so patients keep a reliable care history.",
  },
  {
    title: "Safe payment handling",
    detail:
      "Consultation fees come from the doctor's saved profile, payments run through SSLCommerz, and every success callback is verified before an appointment is confirmed.",
  },
  {
    title: "Clear emergency escalation",
    detail:
      "Our AI assistant and contact channels direct anyone with chest pain, breathing difficulty, stroke signs, heavy bleeding, or self-harm thoughts to call 999 immediately.",
  },
];

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-slate-50">
      <section className="bg-gradient-to-br from-teal-900 via-teal-800 to-slate-900 py-16 text-white sm:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-teal-100">
            <HeartHandshake className="h-4 w-4" aria-hidden="true" />
            About CareSync
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-bold tracking-tight sm:text-4xl">
            Specialist healthcare, coordinated around every patient in Bangladesh
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-7 text-teal-50/90">
            CareSync is a telehealth and specialist booking platform that connects
            patients with verified doctors for online and in-person consultations.
            From finding the right department to paying securely and receiving a
            digital prescription, every step is designed to be simple and safe.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-14 px-4 py-14 sm:px-6 lg:px-8">
        <section className="grid gap-6 md:grid-cols-2">
          <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Target className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">Our Mission</h2>
            <p className="mt-2 leading-7 text-slate-600">
              To make quality specialist care accessible to everyone in Bangladesh by
              letting patients compare verified doctors, book a convenient slot, and
              complete payment without visiting a hospital for paperwork.
            </p>
          </article>

          <article className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 text-teal-700">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-slate-900">Our Vision</h2>
            <p className="mt-2 leading-7 text-slate-600">
              A healthcare system where distance and paperwork never delay care: every
              family can reach a trusted specialist online, and every doctor has a
              reliable record of their patients&apos; history.
            </p>
          </article>
        </section>

        <section>
          <div className="flex items-center gap-2">
            <Users className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-slate-900">Advisory Team</h2>
          </div>
          <p className="mt-2 max-w-2xl text-slate-600">
            CareSync&apos;s clinical advisory group reviews our specialty catalogue,
            triage wording, and patient safety practices.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {ADVISORS.map((advisor) => (
              <article
                key={advisor.name}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                    <Stethoscope className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <div>
                    <h3 className="font-semibold text-slate-900">{advisor.name}</h3>
                    <p className="text-sm font-medium text-teal-700">{advisor.role}</p>
                  </div>
                </div>
                <p className="mt-3 flex-1 text-sm leading-6 text-slate-600">
                  {advisor.detail}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section>
          <div className="flex items-center gap-2">
            <Building2 className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-slate-900">Partner Centres</h2>
          </div>
          <p className="mt-2 max-w-2xl text-slate-600">
            In-person slots are offered at partner clinics and diagnostic centres that
            meet our cleanliness, consent, and record-keeping standards.
          </p>
          <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PARTNER_CENTERS.map((centre) => (
              <article
                key={centre.name}
                className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <h3 className="font-semibold text-slate-900">{centre.name}</h3>
                <p className="mt-1 text-sm text-slate-500">{centre.location}</p>
                <p className="mt-3 flex-1 text-sm leading-6 text-teal-800">
                  {centre.services}
                </p>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-2xl font-bold text-slate-900">Clinical Standards</h2>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {CLINICAL_STANDARDS.map((standard) => (
              <div key={standard.title} className="flex gap-3">
                <ClipboardCheck
                  className="mt-0.5 h-5 w-5 shrink-0 text-teal-700"
                  aria-hidden="true"
                />
                <div>
                  <h3 className="font-semibold text-slate-900">{standard.title}</h3>
                  <p className="mt-1 text-sm leading-6 text-slate-600">
                    {standard.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col items-start gap-4 rounded-2xl bg-teal-900 p-8 text-white sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold">Need help choosing a specialist?</h2>
            <p className="mt-1 text-sm text-teal-100">
              Browse verified doctors or talk to our support team in Dhanmondi, Dhaka.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/doctors"
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-sm font-semibold text-teal-900 hover:bg-teal-50"
            >
              <BadgeCheck className="h-4 w-4" aria-hidden="true" />
              Find Specialists
            </Link>
            <Link
              href="/contact"
              className="inline-flex items-center gap-2 rounded-lg border border-teal-200/50 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/10"
            >
              Contact Support
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
