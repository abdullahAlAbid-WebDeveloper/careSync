"use client";

import { useState } from "react";

export default function NotFoundPage() {
  const [showRetry, setShowRetry] = useState(false);

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-3xl mx-auto px-4 text-center">
        <h1 className="text-5xl font-bold text-slate-900 mb-2">
          404
        </h1>
        <p className="text-slate-600 text-lg mb-8">
          Pagina bulunamadı
        </p>

        <div className="bg-slate-100 rounded-xl p-8 max-w-md mx-auto mb-12">
          <p className="text-slate-500 text-sm mb-4">
            The page you're looking for doesn't exist or has been removed.
          </p>
          <p className="text-slate-400 text-xs">
            Please check the URL or go back home.
          </p>
        </div>

        <button
          onClick={() => setShowRetry(true)}
          className="inline-flex items-center gap-2 px-6 py-3 border border-teal-500 rounded-lg font-medium text-teal-600 hover:bg-teal-50 hover:text-teal-900 transition-colors"
        >
          Go Home
          <svg
            className="w-4 h-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M5 12h14M12 5l7 7-7 7" />
          </svg>
        </button>

        {showRetry && (
          <p className="mt-6 text-slate-500 text-sm">
            Redirecting you home...
          </p>
        )}
      </div>
    </div>
  );
}