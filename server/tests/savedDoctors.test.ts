import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import app from "../src/app.js";
import { DepartmentModel } from "../src/modules/departments/department.model.js";
import { DoctorProfileModel } from "../src/modules/doctors/doctor.model.js";
import { SavedDoctorModel } from "../src/modules/patients/saved-doctor.model.js";
import { UserModel } from "../src/modules/users/user.model.js";
import type { Role, UserStatus } from "../src/types/auth.js";
import { startTestContext, type TestContext } from "./testContext.js";

let ctx: TestContext;

async function createUser(
  role: Role,
  name: string,
  status: UserStatus = "active",
) {
  const suffix = new mongoose.Types.ObjectId().toString();

  return UserModel.create({
    name,
    email: `${role}-${suffix}@caresync.test`,
    role,
    status,
  });
}

async function authHeader(user: { _id: mongoose.Types.ObjectId }) {
  const token = await ctx.signToken(user._id.toString());
  return `Bearer ${token}`;
}

async function createDoctor(
  departmentId: string,
  name: string,
  options: {
    verificationStatus?: "approved" | "pending";
    userStatus?: UserStatus;
    rating?: number;
    fee?: number;
  } = {},
) {
  const suffix = new mongoose.Types.ObjectId().toString();
  const user = await UserModel.create({
    name,
    email: `doctor-${suffix}@caresync.test`,
    role: "doctor",
    status: options.userStatus ?? "active",
  });

  const profile = await DoctorProfileModel.create({
    userId: user._id,
    departmentId,
    specialty: "Cardiology",
    clinic: "CareSync Heart Centre",
    location: "Dhanmondi, Dhaka",
    fee: options.fee ?? 1200,
    registrationNumber: `BMDC-${suffix}`,
    licenseDocument: `https://docs.caresync.test/licenses/${suffix}.pdf`,
    experience: 8,
    verificationStatus: options.verificationStatus ?? "approved",
    rating: options.rating ?? 4.8,
  });

  return { user, profile };
}

beforeAll(async () => {
  ctx = await startTestContext();
});

afterAll(async () => {
  await ctx.close();
});

beforeEach(async () => {
  await Promise.all([
    UserModel.deleteMany({}),
    DepartmentModel.deleteMany({}),
    DoctorProfileModel.deleteMany({}),
    SavedDoctorModel.deleteMany({}),
  ]);
});

describe("Patient saved doctors", () => {
  it("saves, lists and removes only the logged-in patient's real saved doctors", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user: doctorAUser, profile: doctorA } = await createDoctor(
      department.id,
      "Dr. Ayesha Rahman",
      { rating: 4.8, fee: 1200 },
    );
    const { profile: doctorB } = await createDoctor(
      department.id,
      "Dr. Imran Hossain",
      { rating: 4.4, fee: 900 },
    );
    const { profile: pendingDoctor } = await createDoctor(
      department.id,
      "Dr. Pending Review",
      { verificationStatus: "pending" },
    );
    const { profile: suspendedDoctor } = await createDoctor(
      department.id,
      "Dr. Suspended Account",
      { userStatus: "suspended" },
    );
    const patientA = await createUser("patient", "Tanvir Ahmed");
    const patientB = await createUser("patient", "Nusrat Jahan");
    const savedDoctorsPath = "/api/patients/saved-doctors";

    const unauthenticated = await request(app).get(savedDoctorsPath);
    expect(unauthenticated.status).toBe(401);

    const doctorAttempt = await request(app)
      .get(savedDoctorsPath)
      .set("Authorization", await authHeader(doctorAUser));
    expect(doctorAttempt.status).toBe(403);

    const invalidBody = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({});
    expect(invalidBody.status).toBe(400);

    const invalidId = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: "not-a-valid-id" });
    expect(invalidId.status).toBe(400);

    const pendingAttempt = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: pendingDoctor._id.toString() });
    expect(pendingAttempt.status).toBe(404);

    const suspendedAttempt = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: suspendedDoctor._id.toString() });
    expect(suspendedAttempt.status).toBe(404);

    const firstSave = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: doctorA._id.toString() });
    expect(firstSave.status).toBe(201);
    expect(firstSave.body.message).toBe("Doctor saved");
    expect(firstSave.body.data).toMatchObject({
      id: doctorA._id.toString(),
      name: "Dr. Ayesha Rahman",
      specialty: "Cardiology",
      clinic: "CareSync Heart Centre",
      location: "Dhanmondi, Dhaka",
      fee: 1200,
      experience: 8,
      rating: 4.8,
      department: { id: department.id, name: "Cardiology" },
    });
    expect(firstSave.body.data.savedAt).toEqual(expect.any(String));

    const duplicateSave = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: doctorA._id.toString() });
    expect(duplicateSave.status).toBe(200);
    expect(duplicateSave.body.message).toBe("Doctor already saved");
    expect(duplicateSave.body.data.id).toBe(doctorA._id.toString());

    const secondSave = await request(app)
      .post(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA))
      .send({ doctorId: doctorB._id.toString() });
    expect(secondSave.status).toBe(201);

    const patientAList = await request(app)
      .get(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA));
    expect(patientAList.status).toBe(200);
    expect(patientAList.body.data.pagination).toMatchObject({
      total: 2,
      page: 1,
      limit: 10,
      totalPages: 1,
      skip: 0,
    });
    expect(patientAList.body.data.savedDoctors).toHaveLength(2);
    expect(
      patientAList.body.data.savedDoctors.map(
        (doctor: { id: string }) => doctor.id,
      ),
    ).toEqual([doctorB._id.toString(), doctorA._id.toString()]);

    const patientAListPaginated = await request(app)
      .get(`${savedDoctorsPath}?skip=1&limit=1`)
      .set("Authorization", await authHeader(patientA));
    expect(patientAListPaginated.status).toBe(200);
    expect(patientAListPaginated.body.data.pagination).toMatchObject({
      total: 2,
      page: 2,
      limit: 1,
      totalPages: 2,
      skip: 1,
    });
    expect(patientAListPaginated.body.data.savedDoctors).toHaveLength(1);
    expect(patientAListPaginated.body.data.savedDoctors[0].id).toBe(
      doctorA._id.toString(),
    );

    const patientBList = await request(app)
      .get(savedDoctorsPath)
      .set("Authorization", await authHeader(patientB));
    expect(patientBList.status).toBe(200);
    expect(patientBList.body.data.savedDoctors).toEqual([]);
    expect(patientBList.body.data.pagination.total).toBe(0);

    const crossPatientDelete = await request(app)
      .delete(`${savedDoctorsPath}/${doctorA._id.toString()}`)
      .set("Authorization", await authHeader(patientB));
    expect(crossPatientDelete.status).toBe(404);

    const invalidDeleteId = await request(app)
      .delete(`${savedDoctorsPath}/not-a-valid-id`)
      .set("Authorization", await authHeader(patientA));
    expect(invalidDeleteId.status).toBe(400);

    const patientAStillHasSaved = await request(app)
      .get(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA));
    expect(patientAStillHasSaved.body.data.savedDoctors).toHaveLength(2);

    const removeSaved = await request(app)
      .delete(`${savedDoctorsPath}/${doctorA._id.toString()}`)
      .set("Authorization", await authHeader(patientA));
    expect(removeSaved.status).toBe(200);
    expect(removeSaved.body.data).toEqual({ doctorId: doctorA._id.toString() });

    const removeAgain = await request(app)
      .delete(`${savedDoctorsPath}/${doctorA._id.toString()}`)
      .set("Authorization", await authHeader(patientA));
    expect(removeAgain.status).toBe(404);

    const patientAListAfterRemove = await request(app)
      .get(savedDoctorsPath)
      .set("Authorization", await authHeader(patientA));
    expect(patientAListAfterRemove.status).toBe(200);
    expect(patientAListAfterRemove.body.data.savedDoctors).toHaveLength(1);
    expect(patientAListAfterRemove.body.data.savedDoctors[0].id).toBe(
      doctorB._id.toString(),
    );
  });
});
