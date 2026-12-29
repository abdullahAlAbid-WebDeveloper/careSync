"use client";

import { useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  ShieldAlert,
} from "lucide-react";
import { toast } from "sonner";

import { API_URL } from "@/lib/api-client";
import { useSession } from "@/lib/auth-client";

const HOTLINES = [
  {
    label: "Appointment & booking helpline",
    number: "+880 1712 345678",
    hours: "Sat - Thu, 9:00 AM - 9:00 PM",
  },
  {
    label: "Patient support hotline",
    number: "+880 2 4100 1234",
    hours: "Sat - Thu, 9:00 AM - 6:00 PM",
  },
];

export default function ContactPage() {
  const { data: session } = useSession();
  const [nameOverride, setNameOverride] = useState<string | null>(null);
  const [emailOverride, setEmailOverride] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Prefill from the signed-in session as soon as it loads, while still
  // letting the visitor edit (or clear) the fields freely.
  const name = nameOverride ?? session?.user?.name ?? "";
  const email = emailOverride ?? session?.user?.email ?? "";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;

    setError(null);
    setSuccess(null);

    const payload = {
      name: name.trim(),
      email: email.trim(),
      subject: subject.trim(),
      message: message.trim(),
    };

    if (payload.name.length < 2) {
      setError("Please enter your full name.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (payload.subject.length < 3) {
      setError("Please enter a subject for your ticket.");
      return;
    }
    if (payload.message.length < 10) {
      setError("Please describe your issue in at least 10 characters.");
      return;
    }

    setSubmitting(true);

    try {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      // Signed-in visitors submit with their token so the ticket is linked to
      // their account; signed-out visitors can still submit as guests.
      if (session?.user) {
        const tokenResponse = await fetch("/api/auth/token", {
          cache: "no-store",
        });
        const tokenBody = (await tokenResponse
          .json()
          .catch(() => null)) as { token?: string } | null;

        if (tokenResponse.ok && tokenBody?.token) {
          headers.Authorization = `Bearer ${tokenBody.token}`;
        }
      }

      const response = await fetch(`${API_URL}/api/support-tickets`, {
        method: "POST",
        headers,
        body: JSON.stringify(payload),
      });

      const body = (await response
        .json()
        .catch(() => null)) as { success?: boolean; message?: string } | null;

      if (!response.ok || !body?.success) {
        throw new Error(
          body?.message ||
            "Could not submit your support ticket. Please try again.",
        );
      }

      setSuccess(
        "Thanks! Your support ticket has been created. Our team will get back to you by email.",
      );
      toast.success("Support ticket submitted");
      setSubject("");
      setMessage("");
    } catch (caught) {
      const messageText =
        caught instanceof Error &&
        caught.message &&
        caught.message !== "Failed to fetch"
          ? caught.message
          : "We could not reach CareSync. Please check your connection and try again.";
      setError(messageText);
      toast.error(messageText);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <header className="mb-10 max-w-2xl">
          <h1 className="text-4xl font-bold tracking-tight text-slate-900">
            Contact CareSync
          </h1>
          <p className="mt-3 text-lg text-slate-600">
            Questions about a booking, payment, or your account? Reach our team
            through the hotlines below or submit a support ticket and we will
            reply by email.
          </p>
        </header>

        <div className="grid gap-8 lg:grid-cols-2">
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-xl font-semibold text-slate-900">
                Contact information
              </h2>
              <ul className="mt-4 space-y-4 text-sm text-slate-600">
                <li className="flex items-start gap-3">
                  <Mail
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-slate-800">Email</p>
                    <a
                      href="mailto:support@caresync.com"
                      className="hover:text-teal-700 hover:underline"
                    >
                      support@caresync.com
                    </a>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <MapPin
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-slate-800">Office</p>
                    <p>House 12, Road 5, Dhanmondi, Dhaka 1205, Bangladesh</p>
                  </div>
                </li>
                <li className="flex items-start gap-3">
                  <Clock
                    className="mt-0.5 h-5 w-5 shrink-0 text-teal-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium text-slate-800">Support hours</p>
                    <p>Saturday - Thursday, 9:00 AM - 9:00 PM (Asia/Dhaka)</p>
                  </div>
                </li>
              </ul>
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="flex items-center gap-2 text-xl font-semibold text-slate-900">
                <Phone className="h-5 w-5 text-teal-600" aria-hidden="true" />
                Hotlines
              </h2>
              <ul className="mt-4 space-y-4">
                {HOTLINES.map((hotline) => (
                  <li
                    key={hotline.number}
                    className="rounded-xl border border-slate-100 bg-slate-50 p-4"
                  >
                    <p className="text-sm font-medium text-slate-800">
                      {hotline.label}
                    </p>
                    <a
                      href={`tel:${hotline.number.replace(/[^+\d]/g, "")}`}
                      className="mt-1 block text-lg font-semibold text-teal-700 hover:underline"
                    >
                      {hotline.number}
                    </a>
                    <p className="mt-1 text-xs text-slate-500">
                      {hotline.hours}
                    </p>
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-red-200 bg-red-50 p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-red-800">
                <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                Emergency helpline
              </h2>
              <p className="mt-2 text-sm leading-6 text-red-800">
                CareSync is not an emergency service. For chest pain, breathing
                difficulty, stroke symptoms, heavy bleeding, or thoughts of
                self-harm, call the national emergency helpline immediately.
              </p>
              <a
                href="tel:999"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                Call 999 (24/7)
              </a>
            </section>

            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-100 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900">
                  Find our office
                </h2>
                <p className="text-sm text-slate-500">
                  Dhanmondi, Dhaka, Bangladesh
                </p>
              </div>
              <iframe
                title="Map showing CareSync office in Dhanmondi, Dhaka"
                src="https://www.google.com/maps?q=Dhanmondi%2C%20Dhaka%2C%20Bangladesh&output=embed"
                className="h-64 w-full border-0"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </section>
          </div>

          <section className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <h2 className="text-xl font-semibold text-slate-900">
              Submit a support ticket
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Fill in the form below and our support team will create a ticket
              and follow up by email.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div>
                <label
                  htmlFor="contact-name"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Your name
                </label>
                <input
                  id="contact-name"
                  name="name"
                  type="text"
                  value={name}
                  onChange={(event) => setNameOverride(event.target.value)}
                  placeholder="Your full name"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={100}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-email"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Email
                </label>
                <input
                  id="contact-email"
                  name="email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmailOverride(event.target.value)}
                  placeholder="your@email.com"
                  autoComplete="email"
                  required
                  maxLength={150}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-subject"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Subject
                </label>
                <input
                  id="contact-subject"
                  name="subject"
                  type="text"
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  placeholder="How can we help?"
                  required
                  minLength={3}
                  maxLength={150}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>

              <div>
                <label
                  htmlFor="contact-message"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Message
                </label>
                <textarea
                  id="contact-message"
                  name="message"
                  rows={5}
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Describe your question or issue (at least 10 characters)"
                  required
                  minLength={10}
                  maxLength={2000}
                  className="w-full resize-y rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus:border-teal-500 focus:outline-none focus:ring-2 focus:ring-teal-500/30"
                />
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
                >
                  {error}
                </div>
              )}

              {success && (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-lg border border-teal-200 bg-teal-50 px-4 py-3 text-sm text-teal-800"
                >
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0"
                    aria-hidden="true"
                  />
                  <span>{success}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Loader2
                      className="h-4 w-4 animate-spin"
                      aria-hidden="true"
                    />
                    Submitting ticket...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit support ticket
                  </>
                )}
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
