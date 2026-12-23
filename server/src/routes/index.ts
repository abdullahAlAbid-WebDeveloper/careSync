import { Router } from "express";
import userRouter from "../modules/users/user.route.js";

const apiRouter = Router();

apiRouter.use("/me", userRouter);

export default apiRouter;
