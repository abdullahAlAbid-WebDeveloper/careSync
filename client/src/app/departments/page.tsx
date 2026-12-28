"use client";

import { useState } from "react";
import Link from "next/link";

export default function DepartmentsPage() {
  const departments = [
    { id: "cardiology", name: "Cardiology", description: "Heart and cardiovascular care" },
    { id: "neurology", name: "Neurology", description: "Brain and nervous system care" },
    { id: "pediatrics", name: "Pediatrics", description: "Children's health care" },
    { id: "dermatology", name: "Dermatology", description: "Skin, hair, and nail care" },
    { id: "orthopedics", name: "Orthopedics", description: "Bone and joint care" },
    { id: "general-medicine", name: "General Medicine", description: "Primary care for all ages" },
  ];

  const [selectedDepartment, setSelectedDepartment] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  return (
    <div className="min-h-screen bg-background py-12">
      <div className="max-w-6xl mx-auto px-4">
        <header className="mb-8">
          <h1 className="text-4xl font-bold text-slate-900 mb-4">
            Departments & Specialties
          </h1>
          <p className="text-slate-600 text-lg">
            Find the right specialist for your needs. Browse by department below.
          </p>
        </header>

        <section className="mb-8">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <button
              onClick={() => setSelectedDepartment("")}
              className={`px-4 py-2 rounded ${
                !selectedDepartment
                  ? "bg-te-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 border border-slate-300"
              }`}
              aria-pressed={!selectedDepartment}
            >
              All Departments
            </button>
            {departments.map((dept) => (
              <button
                key={dept.id}
                onClick={() => setSelectedDepartment(dept.id)}
                className={`px-4 py-2 rounded ${
                  selectedDepartment === dept.id
                    ? "bg-te-600 text-white"
                    : "text-slate-600 hover:bg-slate-100 border border-slate-300"
                }`}
              >
                {dept.name}
              </button>
            ))}
          </div>
        </section>

        {selectedDepartment && (
          <section className="mb-8">
            <h2 className="text-2xl font-medium text-slate-600 mb-4">
              {departments.find((d) => d.id === selectedDepartment)?.name} Doctors
            </h2>
            <p className="text-slate-500">
              Loading doctors for {selectedDepartment} department...
            </p>
          </section>
        )}

        <footer className="pt-8 border-t border-slate-200/50">
          <p className="text-slate-500 text-center">
            <Link href="/#doctors" className="text-teal-600 hover:underline">
              View all doctors
            </Link>
          </p>
        </footer>
      </div>
    </div>
  );
}