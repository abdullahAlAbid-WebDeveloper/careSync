export const API_ROUTES = {
  me: "/api/me",
  departments: "/api/departments",
  analytics: {
    doctor: "/api/analytics/doctor",
  },
  patient: {
    base: "/api/patients",
    appointments: "/appointments",
    payments: "/payments",
    savedDoctors: "/saved-doctors",
  },
  doctor: {
    base: "/api/doctors",
    me: "/me",
    queue: "/queue",
    prescriptions: "/prescriptions",
  },
  slots: {
    base: "/api/slots",
    me: "/me",
  },
  appointments: {
    base: "/api/appointments",
    me: "/me",
  },
  admin: {
    base: "/api/admin",
    doctors: "/doctors/applications",
    users: "/users",
    bookings: "/bookings",
    transactions: "/transactions",
    topSpecialty: "/admin/top-specialty",
    revenue: "/admin/revenue",
  },
  ai: {
    base: "/api/ai",
    suggestions: "/suggestions",
  },
};
