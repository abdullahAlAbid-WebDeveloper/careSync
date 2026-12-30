"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  ChevronLeft,
  ChevronRight,
  Quote,
  Star,
} from "lucide-react";

const TESTIMONIALS = [
  {
    quote:
      "I booked an online cardiology consultation for my father in a few minutes. The doctor explained his blood pressure medicines clearly and the prescription appeared in his account the same day.",
    name: "Nusrat Jahan",
    detail: "Cardiology patient's daughter · Dhanmondi, Dhaka",
    rating: 5,
  },
  {
    quote:
      "The filter by city and fee helped me find a dermatologist near my office. Payment was straightforward, and I received a reminder before the appointment.",
    name: "Rafiqul Islam",
    detail: "Dermatology patient · Chattogram",
    rating: 5,
  },
  {
    quote:
      "My son had a high fever at night. I used the AI assistant to understand how urgent it was, then booked a pediatrician for the next morning. The emergency guidance was very clear.",
    name: "Sadia Afrin",
    detail: "Pediatrics patient's mother · Sylhet",
    rating: 4,
  },
];

export function TestimonialSlider() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const testimonial = TESTIMONIALS[currentIndex];

  function showPrevious() {
    setCurrentIndex((index) =>
      index === 0 ? TESTIMONIALS.length - 1 : index - 1,
    );
  }

  function showNext() {
    setCurrentIndex((index) =>
      index === TESTIMONIALS.length - 1 ? 0 : index + 1,
    );
  }

  return (
    <section className="bg-slate-50 py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-600">
            Patient stories
          </p>
          <h2 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Care that people trust
          </h2>
        </div>

        <div className="relative mt-10 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <Quote
            className="absolute right-6 top-6 h-10 w-10 text-teal-100"
            aria-hidden="true"
          />

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={currentIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.25, ease: "easeOut" }}
              aria-live="polite"
            >
              <div className="flex items-center gap-1" aria-label={`${testimonial.rating} out of 5 stars`}>
              {Array.from({ length: 5 }).map((_, starIndex) => (
                <Star
                  key={starIndex}
                  className={`h-4 w-4 ${
                    starIndex < testimonial.rating
                      ? "fill-amber-400 text-amber-400"
                      : "text-slate-200"
                  }`}
                  aria-hidden="true"
                />
              ))}
            </div>

            <blockquote className="mt-5 text-base leading-7 text-slate-700 sm:text-lg sm:leading-8">
              &ldquo;{testimonial.quote}&rdquo;
            </blockquote>

            <div className="mt-6">
              <p className="font-semibold text-slate-900">
                {testimonial.name}
              </p>
              <p className="text-sm text-slate-500">{testimonial.detail}</p>
            </div>
            </motion.div>
          </AnimatePresence>

          <div className="mt-8 flex items-center justify-between">
            <div className="flex gap-2">
              {TESTIMONIALS.map((item, index) => (
                <button
                  key={item.name}
                  type="button"
                  aria-label={`Show testimonial from ${item.name}`}
                  aria-current={index === currentIndex}
                  onClick={() => setCurrentIndex(index)}
                  className={`h-2 rounded-full transition-all ${
                    index === currentIndex
                      ? "w-6 bg-teal-600"
                      : "w-2 bg-slate-300 hover:bg-slate-400"
                  }`}
                />
              ))}
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={showPrevious}
                aria-label="Previous testimonial"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-teal-300 hover:text-teal-700"
              >
                <ChevronLeft className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={showNext}
                aria-label="Next testimonial"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 text-slate-600 transition-colors hover:border-teal-300 hover:text-teal-700"
              >
                <ChevronRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
