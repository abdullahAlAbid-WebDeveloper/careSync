import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import type { Db } from "mongodb";
import { connectDB, disconnectDB } from "../src/config/db.js";
import { DepartmentModel } from "../src/modules/departments/department.model.js";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model.js";
import { UserModel } from "../src/modules/users/user.model.js";

const ADMIN_EMAIL = "admin@caresync.bd";
const ADMIN_PASSWORD = "Admin@123!";
const DOCTOR_EMAIL = "doctor@caresync.bd";
const DOCTOR_PASSWORD = "Doctor@123!";
const PATIENT_EMAIL = "patient@caresync.bd";
const PATIENT_PASSWORD = "Patient@123!";

/**
 * Better Auth stores email/password credentials in the `account` collection
 * (providerId "credential") using an scrypt hash formatted as `salt:key`.
 * Seeding only the `user` document is not enough to sign in, so we reproduce
 * the exact hash format Better Auth's password verifier expects.
 */
function hashBetterAuthPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password.normalize("NFKC"), salt, 64, {
    N: 16384,
    r: 16,
    p: 1,
    maxmem: 128 * 16384 * 16 * 2,
  }).toString("hex");

  return `${salt}:${key}`;
}

async function upsertTestUser(
  db: Db,
  input: {
    name: string;
    email: string;
    password: string;
    role: "admin" | "doctor" | "patient";
  },
) {
  const user = await UserModel.findOneAndUpdate(
    { email: input.email },
    {
      $set: {
        name: input.name,
        role: input.role,
        status: "active",
        emailVerified: true,
      },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );

  const now = new Date();
  const passwordHash = hashBetterAuthPassword(input.password);

  // Better Auth's MongoDB adapter stores the user id as an ObjectId on the
  // account document and mirrors it as a string in `accountId`.
  await db.collection("account").updateOne(
    { userId: user._id, providerId: "credential" },
    {
      $set: {
        accountId: user._id.toString(),
        password: passwordHash,
        updatedAt: now,
      },
      $setOnInsert: {
        userId: user._id,
        providerId: "credential",
        createdAt: now,
      },
    },
    { upsert: true },
  );

  return user;
}

async function seed() {
  console.log("Starting database seed...");

  const mongo = await connectDB();
  const db = mongo.connection.db;

  if (!db) {
    throw new Error("MongoDB connection is not ready");
  }

  // 1. Departments
  const departmentNames = [
    "Cardiology",
    "Neurology",
    "Pediatrics",
    "Dermatology",
    "Orthopedics",
    "General Medicine",
  ];

  const departments = await Promise.all(
    departmentNames.map((name) =>
      DepartmentModel.findOneAndUpdate(
        { name },
        { name },
        { upsert: true, returnDocument: "after" },
      ),
    ),
  );
  console.log(`Ensured ${departments.length} departments`);

  // 2. Admin (created only by the seed script, never from a request)
  await upsertTestUser(db, {
    name: "Super Admin",
    email: ADMIN_EMAIL,
    password: ADMIN_PASSWORD,
    role: "admin",
  });
  console.log(`Seeded admin: ${ADMIN_EMAIL}`);

  // 3. Doctor + approved doctor profile
  // Use a realistic Bangladeshi doctor name (NOT "Dr. Test Doctor" which seeds junk data)
  const doctorUser = await upsertTestUser(db, {
    name: "Dr. Mohammad Al Amin",
    email: DOCTOR_EMAIL,
    password: DOCTOR_PASSWORD,
    role: "doctor",
  });

  const generalMedicine = departments.find(
    (department) => department.name === "General Medicine",
  );

  if (!generalMedicine) {
    throw new Error("General Medicine department was not created");
  }

  await DoctorProfileModel.findOneAndUpdate(
    { userId: doctorUser._id },
    {
      $set: {
        departmentId: generalMedicine._id,
        specialty: "General Medicine",
        clinic: "CareSync Medical Centre",
        location: "Dhanmondi, Dhaka",
        fee: 500,
        registrationNumber: "BMDC-SEED-0001",
        licenseDocument:
          "https://placehold.co/600x800/png?text=Sample+Medical+License",
        experience: 5,
        bio: "Family medicine specialist providing online and in-person consultations in Dhaka.",
        verificationStatus: "approved",
      },
      $setOnInsert: { rating: 0 },
    },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true },
  );
  console.log(`Seeded doctor: ${DOCTOR_EMAIL}`);

  // 4. Patient
  await upsertTestUser(db, {
    name: "Test Patient",
    email: PATIENT_EMAIL,
    password: PATIENT_PASSWORD,
    role: "patient",
  });
  console.log(`Seeded patient: ${PATIENT_EMAIL}`);

  console.log("Seed complete!");
}

seed()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectDB();
  });
