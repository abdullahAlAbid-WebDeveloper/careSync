"use client";

import { useState } from "react";

export default function ContactPage() {
  const [showSent, setShowSent] = useState(false);

  const handleSubmit = () => {
    setShowSent(true);
    // Reset after 3 seconds
    const timer = setTimeout(() => setShowSent(false), 3000);
    return false;
  };

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-6xl mx-auto px-4">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            Contact
          </h1>
          <p className="text-slate-600 text-lg">
            Get in touch with us for any inquiries or support.
          </p>
        </header>

        <section className="mb-8">
          <h2 className="text-2xl font-medium text-slate-600 mb-4">Contact Information</h2>
          <div className="grid grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-teal-600 mb-2">Email</h3>
              <p className="text-slate-600">info@caresync.example.com</p>
            </div>
            <div>
              <h3 className="text-sm font-medium text-teal-600 mb-2">Phone</h3>
              <p className="text-slate-600">+880 1XXXX XXXXX</p>
            </div>
          </div>
        </section>

        <section className="mb-8">
          <h2 className="text-2xl font-medium text-slate-600 mb-4">Send Us a Message</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                Your Name
              </label>
              <input
                type="text"
                placeholder="Your full name"
                required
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
                required
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                Subject
              </label>
              <input
                type="text"
                placeholder="Subject"
                required
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-600 mb-2">
                Message
              </label>
              <textarea
                rows={4}
                placeholder="Your message..."
                required
                className="w-full px-3 py-2 border border-slate-300 rounded focus:outline-none focus:ring-2 focus:ring-teal-500 resize-none"
              /></textarea>
            </div>
            <button
              type="submit"
              className="w-full bg-teal-600 text-white py-2 rounded hover:bg-teal-700 transition-colors"
            >
              Send
            </button>
          </form>
        </section>

        {showSent && (
          <div className="mt-8 text-center">
            <div className="bg-te-100 text-te-800 rounded px-6 py-4 inline-block">
              <p className="font-medium">Message sent successfully!</p>
              <p className="text-sm mt-1">We'll get back to you soon.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}