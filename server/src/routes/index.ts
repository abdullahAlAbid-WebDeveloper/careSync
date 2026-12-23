import { Router } from "express";
import adminRouter from "../modules/admin/admin.route.js";
import departmentRouter from "../modules/departments/department.route.js";
import doctorRouter from "../modules/doctors/doctor.route.js";
import supportTicketRouter from "../modules/support-tickets/supportTicket.route.js";
import userRouter from "../modules/users/user.route.js";

const apiRouter = Router();

apiRouter.use("/me", userRouter);
apiRouter.use("/departments", departmentRouter);
apiRouter.use("/doctors", doctorRouter);
apiRouter.use("/admin", adminRouter);
apiRouter.use("/support-tickets", supportTicketRouter);

export default apiRouter;
