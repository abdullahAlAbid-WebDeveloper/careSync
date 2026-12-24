export const API_ROUTES = {
  me: "/api/me",
  patient: {
    base: "/api/patients",
    appointments: "/appointments",
    payments: "/payments",
    savedDoctors: "/saved-doctors",
  },
  doctor: {
    base: "/api/doctor",
    slots: "/slots",
  },
  admin: {
    base: "/api/admin",
    doctors: "/doctors/applications",
    users: "/users",
  },
};