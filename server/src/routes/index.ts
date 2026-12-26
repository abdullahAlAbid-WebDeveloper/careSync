import { Router } from "express";
import adminRouter from "../modules/admin/admin.route.js";
import analyticsRouter from "../modules/analytics/analytics.route.js";
import appointmentRouter from "../modules/appointments/appointment.route.js";
import departmentRouter from "../modules/departments/department.route.js";
import doctorRouter from "../modules/doctors/doctor.route.js";
import patientRouter from "../modules/patients/patient.route.js";
import supportTicketRouter from "../modules/support-tickets/supportTicket.route.js";
import slotRouter from "../modules/slots/slot.route.js";
import userRouter from "../modules/users/user.route.js";
import paymentsRouter from "../modules/payments/payment.route.js";
import imgbbRouter from "../modules/imgbb/imgbb.route.js";

const apiRouter = Router();

apiRouter.use("/me", userRouter);
apiRouter.use("/analytics", analyticsRouter);
apiRouter.use("/appointments", appointmentRouter);
apiRouter.use("/departments", departmentRouter);
apiRouter.use("/doctors", doctorRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/patients", patientRouter);
apiRouter.use("/support-tickets", supportTicketRouter);
apiRouter.use("/slots", slotRouter);
apiRouter.use("/users", userRouter);
apiRouter.use("/payments", paymentsRouter);
apiRouter.use("/imgbb", imgbbRouter);

export default apiRouter;