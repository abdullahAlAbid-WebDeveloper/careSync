import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { getMe, updateMe } from "./user.controller.js";

const userRouter = Router();

userRouter.get("/", requireAuth, getMe);
userRouter.patch("/", requireAuth, updateMe);

export default userRouter;
