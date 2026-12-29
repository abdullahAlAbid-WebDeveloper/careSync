import type { NextFunction, Request, Response } from "express";
import type { Role } from "../../types/auth.js";
import { AppError } from "../../utils/AppError.js";
import { findAuthenticatedUserById } from "../users/user.service.js";
import { verifyAccessToken } from "./auth.service.js";

const readBearerToken = (req: Request): string | null => {
  const header = req.header("authorization");

  if (!header) {
    return null;
  }

  const [scheme, token] = header.split(" ");

  if (scheme?.toLowerCase() !== "bearer" || !token?.trim()) {
    return null;
  }

  return token.trim();
};

export const requireAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = readBearerToken(req);

    if (!token) {
      throw new AppError("Authentication required", 401);
    }

    const userId = await verifyAccessToken(token);
    const user = await findAuthenticatedUserById(userId);

    if (!user) {
      throw new AppError("Invalid or expired token", 401);
    }

    if (user.status !== "active") {
      throw new AppError("Account is suspended", 403);
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

// Attaches req.user when a valid Bearer token is present, but allows the
// request through as a guest when no token is supplied. Used by public forms
// (for example the contact page support ticket) that should work for both
// signed-in and signed-out visitors.
export const optionalAuth = async (
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const token = readBearerToken(req);

    if (!token) {
      next();
      return;
    }

    const userId = await verifyAccessToken(token);
    const user = await findAuthenticatedUserById(userId);

    if (!user) {
      throw new AppError("Invalid or expired token", 401);
    }

    if (user.status !== "active") {
      throw new AppError("Account is suspended", 403);
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};

export const requireRole =
  (...roles: Role[]) =>
  (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError("Authentication required", 401));
      return;
    }

    if (!roles.includes(req.user.role)) {
      next(new AppError("Forbidden: insufficient role", 403));
      return;
    }

    next();
  };
