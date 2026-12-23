import mongoose from "mongoose";
import type { AuthenticatedUser } from "../../types/auth.js";
import type { Role, UserStatus } from "../../types/auth.js";
import { UserModel } from "./user.model.js";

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

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: (user.role ?? "patient") as Role,
    status: (user.status ?? "active") as UserStatus,
    ...(user.phone ? { phone: user.phone } : {}),
    ...(user.bio ? { bio: user.bio } : {}),
  };
}
