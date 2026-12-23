import type { ErrorRequestHandler } from "express";
import mongoose from "mongoose";
import { ZodError } from "zod";
import { env } from "../config/env.js";
import { AppError } from "../utils/AppError.js";

type ErrorResponseBody = {
  success: false;
  message: string;
  errors?: unknown;
  stack?: string;
};

type DuplicateKeyError = {
  code: number;
  keyValue?: Record<string, unknown>;
  keyPattern?: Record<string, unknown>;
};

const isDuplicateKeyError = (error: unknown): error is DuplicateKeyError =>
  typeof error === "object" &&
  error !== null &&
  "code" in error &&
  (error as { code?: unknown }).code === 11000;

const getHttpError = (
  error: unknown,
): { statusCode: number; message: string } | null => {
  if (typeof error !== "object" || error === null) {
    return null;
  }

  const candidate = error as {
    status?: unknown;
    type?: unknown;
    message?: unknown;
  };

  if (
    typeof candidate.status !== "number" ||
    candidate.status < 400 ||
    candidate.status >= 600
  ) {
    return null;
  }

  if (candidate.type === "entity.parse.failed") {
    return { statusCode: 400, message: "Invalid JSON payload" };
  }

  if (candidate.type === "entity.too.large") {
    return { statusCode: 413, message: "Request payload is too large" };
  }

  return {
    statusCode: candidate.status,
    message:
      typeof candidate.message === "string"
        ? candidate.message
        : "Request error",
  };
};

export const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  let statusCode = 500;
  let message = "Internal Server Error";
  let errors: unknown;

  const httpError = getHttpError(error);

  if (error instanceof ZodError) {
    statusCode = 400;
    message = "Validation failed";
    errors = error.issues.map((issue) => ({
      path: issue.path.join("."),
      message: issue.message,
    }));
  } else if (error instanceof AppError) {
    statusCode = error.statusCode;
    message = error.message;
    errors = error.errors;
  } else if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 400;
    message = "Validation failed";
    errors = Object.values(error.errors).map((fieldError) => ({
      path: fieldError.path,
      message: fieldError.message,
    }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${error.path}`;
  } else if (isDuplicateKeyError(error)) {
    const fields = Object.keys(error.keyValue ?? error.keyPattern ?? {});
    statusCode = 409;
    message =
      fields.length > 0
        ? `Duplicate value for ${fields.join(", ")}`
        : "Duplicate value already exists";
    errors = fields.map((field) => ({
      path: field,
      message: `A record with this ${field} already exists`,
    }));
  } else if (httpError) {
    statusCode = httpError.statusCode;
    message = httpError.message;
  }

  if (statusCode >= 500) {
    console.error(error);
  }

  const body: ErrorResponseBody = {
    success: false,
    message,
  };

  if (errors !== undefined) {
    body.errors = errors;
  }

  if (env.NODE_ENV !== "production" && error instanceof Error && error.stack) {
    body.stack = error.stack;
  }

  res.status(statusCode).json(body);
};
