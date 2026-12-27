"use client";

import { Link } from "next/link";
import { Mail, MapPin, Phone, Clock } from "lucide-react";

function ContactSection() {
  return (
    <section id="contact" className="py-20 bg-white">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mx-auto">
          <h2 className="text-3xl font-bold tracking-tight text-slate-900 mb-6">
            Get in Touch
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 mb-8">
            <div className="p-6 border rounded-xl bg-slate-50 hover:bg-teal-50 transition-colors">
              <Mail className="h-6 w-6 text-teal-600 mb-3" aria-hidden="true" />
              <h3 className="font-medium text-slate-700">Email</h3>
              <p className="text-sm text-slate-500">
                support@caresync.bd
              </p>
            </div>
            <div className="p-6 border rounded-xl bg-slate-50 hover:bg-teal-50 transition-colors">
              <MapPin className="h-6 w-6 text-teal-600 mb-3" aria-hidden="true" />
              <h3 className="font-medium text-slate-700">Location</h3>
              <p className="text-sm text-slate-500">
                Dhaka, Bangladesh
              </p>
            </div>
            <div className="p-6 border rounded-xl bg-slate-50 hover:bg-teal-50 transition-colors">
              <Phone className="h-6 w-6 text-teal-600 mb-3" aria-hidden="true" />
              <h3 className="font-medium text-slate-700">Phone</h3>
              <p className="text-sm text-slate-500">
                +880 1712 345678
              </p>
            </div>
            <div className="p-6 border rounded-xl bg-slate-50 hover:bg-teal-50 transition-colors">
              <Clock className="h-6 w-6 text-teal-600 mb-3" aria-hidden="true" />
              <h3 className="font-medium text-slate-700">Hours</h3>
              <p className="text-sm text-slate-500">
                Mon - Fri: 9:00 AM - 6:00 PM
              </p>
            </div>
          </div>

          <div className="mt-8 p-8 border rounded-xl bg-slate-50">
            <h3 className="font-medium text-slate-700 mb-4">Send Message</h3>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Your Name
                </label>
                <input
                  type="text"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  placeholder="Your name"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  required
                  className="w-full px-4 py-3 rounded-xl border border-input bg-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  placeholder="your@email.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Message
                </label>
                <textarea
                  rows={4}
                  required
                  className="w-full px-4 py-3 rounded-xl border border-input bg-background resize-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  placeholder="How can we help you?"
                />
              </div>
              <button
                type="submit"
                className="w-full px-6 py-3 rounded-xl bg-teal-600 text-white font-medium hover:bg-teal-700 transition-colors"
              >
                Send Message
              </button>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}

export default ContactSection;
