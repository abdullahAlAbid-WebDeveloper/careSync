import "dotenv/config";
import { DepartmentModel } from "../src/modules/departments/department.model";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model";
import { ReviewModel } from "../src/modules/reviews/review.model";
import { UserModel } from "../src/modules/users/user.model";
import { hashSync } from "bcrypt";

const ADMIN_PASSWORD = "Admin@123!";
const DOCTOR_PASSWORD = "Doctor@123!";
const PATIENT_PASSWORD = "Patient@123!";

async function seed() {
  console.log("Starting database seed...");

  // 1. Create Departments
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
        { upsert: true, new: true }
      )
    )
  );
  console.log(`Created ${departments.length} departments`);

  // 2. Create Admin User with proper password hash for BetterAuth
  const adminExists = await UserModel.findOne({ email: "admin@caresync.bd" });
  if (!adminExists) {
    const adminPasswordHash = hashSync(ADMIN_PASSWORD, 10);
    await UserModel.create({
      name: "Super Admin",
      email: "admin@caresync.bd",
      role: "admin",
      status: "active",
      password: adminPasswordHash, // BetterAuth expects a `password` field on the user doc
    });
    console.log("Created admin user: admin@caresync.bd");
  }

  // 3. Create Doctor User with proper password hash for BetterAuth
  const doctorUserExists = await UserModel.findOne({ email: "doctor@caresync.bd" });
  if (!doctorUserExists) {
    const doctorPasswordHash = hashSync(DOCTOR_PASSWORD, 10);
    const doctorUser = await UserModel.create({
      name: "Dr. Test Doctor",
      email: "doctor@caresync.bd",
      role: "doctor",
      status: "active",
      password: doctorPasswordHash, // BetterAuth expects a `password` field on the user doc
    });
    console.log("Created doctor user:", doctorUser.email);

    // 4. Create Doctor Profile
    const department = departments.find((d) => d.name === "General Medicine");
    await DoctorProfileModel.create({
      userId: doctorUser._id,
      departmentId: department?._id,
      specialty: "General Medicine",
      clinic: "Test Clinic",
      location: "Dhaka",
      fee: 500,
      registrationNumber: "MD12345",
      licenseDocument: "https://example.com/license.jpg",
      experience: 5,
      verificationStatus: "approved",
      rating: 0,
    });
    console.log("Created doctor profile");
  }

  // 5. Create Patient User with proper password hash for BetterAuth
  const patientUserExists = await UserModel.findOne({ email: "patient@caresync.bd" });
  if (!patientUserExists) {
    const patientPasswordHash = hashSync(PATIENT_PASSWORD, 10);
    await UserModel.create({
      name: "Test Patient",
      email: "patient@caresync.bd",
      role: "patient",
      status: "active",
      password: patientPasswordHash, // BetterAuth expects a `password` field on the user doc
    });
    console.log("Created patient user: patient@caresync.bd");
  }

  // 6. Create Sample Reviews
  const reviewsExist = await ReviewModel.countDocuments({});
  if (reviewsExist === 0) {
    const sampleReviews = [
      { appointmentId: "1", patientId: "1", doctorId: "1", rating: 5, comment: "Excellent doctor!" },
      { appointmentId: "2", patientId: "1", doctorId: "1", rating: 4, comment: "Very helpful" },
    ];
    await ReviewModel.insertMany(sampleReviews);
    console.log("Created sample reviews");
  }

  console.log("Seed complete!");
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});