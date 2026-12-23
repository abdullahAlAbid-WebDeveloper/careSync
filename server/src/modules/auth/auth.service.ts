import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";
import { UserModel } from "../../modules/users/user.model.js";
import { DoctorProfileModel } from "../doctors/doctor.model.js";
import { createDoctorProfileSchema } from "../doctors/doctor.validation.js";
import { Types } from "mongoose";

const remoteJwks = createRemoteJWKSet(new URL(env.JWKS_URL));

export async function verifyAccessToken(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, remoteJwks, {
      issuer: env.AUTH_ISSUER,
      audience: env.CLIENT_URL,
    });

    if (typeof payload.sub !== "string" || payload.sub.length === 0) {
      throw new AppError("Invalid or expired token", 401);
    }

    if (typeof payload.exp !== "number") {
      throw new AppError("Invalid or expired token", 401);
    }

    return payload.sub;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("Invalid or expired token", 401);
  }
}

export async function createDoctorProfileForUser(
  userId: string,
  role: "operator",
): Promise<void> {
  // Check if a profile already exists
  const existingProfile = await DoctorProfileModel.findOne({ userId });
  if (existingProfile) {
    return; // Profile already created
  }

  // Create a default doctor profile with minimal data
  // The user can complete their profile later
  await DoctorProfileModel.create({
    userId: new Types.ObjectId(userId) as Types.ObjectId,
    departmentId: new Types.ObjectId() as unknown as Types.ObjectId, // Will be updated later
    specialty: "",
    clinic: "",
    location: "",
    fee: 0,
    registrationNumber: "",
    licenseDocument: "",
    experience: 0,
    verificationStatus: "pending",
    rejectionReason: null,
    rating: 0,
  });
}

export async function ensureDoctorProfileAfterSignup(
  userId: string,
  role: "operator" | "patient"
): Promise<void> {
  if (role === "operator") {
    await createDoctorProfileForUser(userId, "operator");
  }
  // For patient role, no doctor profile needed
}
