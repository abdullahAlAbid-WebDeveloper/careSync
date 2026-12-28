"use client";

import { useState } from "react";

export default function AboutPage() {
  const [showContact, setShowContact] = useState(false);

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-6xl mx-auto px-4">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            About CareSync
          </h1>
          <p className="text-slate-600 text-lg">
            CareSync is a telehealth platform connecting patients with verified doctors
            for online and in-person consultations. We make it easy to find the right
            specialist, book appointments, and receive digital prescriptions.
          </p>
        </header>

        <section className="mb-8">
          <h2 className="text-2xl font-medium text-slate-600 mb-4">Our Mission</h2>
          <p className="text-slate-600">
            To make quality healthcare accessible to everyone, everywhere, by leveraging
            technology to connect patients with trusted medical professionals.
          </p>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-medium text-slate-600 mb-4">Our Team</h2>
          <p className="text-slate-600">
            Our team comprises healthcare professionals, software engineers, and
            designers dedicated to improving the healthcare experience through
            innovative technology solutions.
          </p>
        </section>

        <div className="mt-8 pt-8 border-t border-slate-200/50">
          <h2 className="text-xl font-medium text-slate-600 mb-4">Contact Us</h2>
          <p className="text-slate-500">
            Have questions or feedback? Reach out to us at info@caresync.example.com
          </p>
          <button
            onClick={() => setShowContact(true)}
            className="mt-2 inline-block text-teal-600 hover:underline"
          >
            Get in Touch
          </button>
        </div>
      </div>

      {/* Contact Modal */}
      {showContact && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur z-50 flex items-center justify-center">
          <div className="bg-white rounded-lg p-8 max-w-md w-full shadow-2xl">
            <h2 className="text-xl font-bold text-slate-900 mb-4">Contact Us</h2>
            <form className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Name
                </label>
                <input
                  type="text"
                  placeholder="Your name"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Email
                </label>
                <input
                  type="email"
                  placeholder="your@email.com"
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-600 mb-2">
                  Message
                </label>
                <textarea
                  rows={3}
                  placeholder="Your message..."
                  className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
                /></textarea>
              </div>
              <button
                type="submit"
                className="w-full bg-teal-600 text-white py-2 rounded hover:bg-teal-700 transition-colors"
              >
                Send Message
              </button>
            </form>
            <button
              onClick={() => setShowContact(false)}
              className="mt-4 text-gray-500 hover:text-slate-600 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}