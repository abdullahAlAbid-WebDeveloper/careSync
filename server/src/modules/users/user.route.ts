import { Router } from "express";
import { requireAuth } from "../auth/auth.middleware.js";
import { getMe } from "./user.controller.js";

const userRouter = Router();

userRouter.get("/", requireAuth, getMe);

export default userRouter;
