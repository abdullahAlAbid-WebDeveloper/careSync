import mongoose from "mongoose";
import { AppError } from "../../utils/AppError.js";
import type { AuthenticatedUser, Role, UserStatus } from "../../types/auth.js";
import { UserModel } from "./user.model.js";
import type { UpdateProfileInput } from "./user.validation.js";

interface ProfileRecord {
  _id: { toString(): string };
  name: string;
  email: string;
  role?: Role;
  status?: UserStatus;
  image?: string;
  phone?: string;
  bio?: string;
}

function toAuthenticatedUser(user: ProfileRecord): AuthenticatedUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: (user.role ?? "patient") as Role,
    status: (user.status ?? "active") as UserStatus,
    ...(user.image ? { image: user.image } : {}),
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.bio ? { bio: user.bio } : {}),
  };
}

export async function findAuthenticatedUserById(
  id: string,
): Promise<AuthenticatedUser | null> {
  if (!mongoose.isValidObjectId(id)) {
    return null;
  }

  const user = await UserModel.findById(id).lean();

  if (!user) {
    return null;
  }

  return toAuthenticatedUser(user);
}

export async function updateMyProfile(
  userId: string,
  input: UpdateProfileInput,
): Promise<AuthenticatedUser> {
  const update: Record<string, string> = {};

  if (input.name !== undefined) update.name = input.name;
  if (input.image !== undefined) update.image = input.image;
  if (input.phone !== undefined) update.phone = input.phone;
  if (input.bio !== undefined) update.bio = input.bio;

  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: update },
    { new: true, runValidators: true },
  ).lean();

  if (!user) {
    throw new AppError("User not found", 404);
  }

  return toAuthenticatedUser(user);
}
