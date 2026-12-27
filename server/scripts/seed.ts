import { DoctorProfileModel } from "../modules/doctors/doctor.model.js";
import { UserModel } from "../modules/users/user.model.js";
import { DepartmentModel } from "../modules/departments/department.model.js";
import { ReviewModel } from "../modules/reviews/review.model.js";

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

  // 2. Create Admin User
  const adminExists = await UserModel.findOne({ email: "admin@caresync.bd" });
  if (!adminExists) {
    const adminPassword = "Admin123!";
    await UserModel.create({
      name: "Super Admin",
      email: "admin@caresync.bd",
      password: adminPassword, // Hashed by better-auth
      role: "admin",
      status: "active",
    });
    console.log("Created admin user");
  }

  // 3. Create Doctor User
  const doctorUserExists = await UserModel.findOne({ email: "doctor@caresync.bd" });
  if (!doctorUserExists) {
    const doctorUser = await UserModel.create({
      name: "Dr. Test Doctor",
      email: "doctor@caresync.bd",
      password: "Doctor123!", // Hashed by better-auth
      role: "doctor",
      status: "active",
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

  // 5. Create Patient User
  const patientUserExists = await UserModel.findOne({ email: "patient@caresync.bd" });
  if (!patientUserExists) {
    await UserModel.create({
      name: "Test Patient",
      email: "patient@caresync.bd",
      password: "Patient123!", // Hashed by better-auth
      role: "patient",
      status: "active",
    });
    console.log("Created patient user");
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
