export const API_ROUTES = {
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