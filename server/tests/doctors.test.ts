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
import { SupportTicketModel } from "../src/modules/support-tickets/supportTicket.model.js";
import {
  UserModel,
  type UserDocument,
} from "../src/modules/users/user.model.js";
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

async function authHeader(user: UserDocument & { _id: mongoose.Types.ObjectId }) {
  const token = await ctx.signToken(user._id.toString(), { role: user.role });
  return `Bearer ${token}`;
}

function makeProfilePayload(
  departmentId: string,
  overrides: Record<string, unknown> = {},
) {
  const suffix = new mongoose.Types.ObjectId().toString();

  return {
    departmentId,
    specialty: "Cardiology",
    clinic: "CareSync Heart Centre",
    location: "Dhanmondi, Dhaka",
    fee: 1200,
    registrationNumber: `BMDC-${suffix}`,
    licenseDocument: `https://docs.caresync.test/licenses/${suffix}.pdf`,
    experience: 8,
    bio: "Consultant cardiologist with a focus on preventive heart care.",
    ...overrides,
  };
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
    SupportTicketModel.deleteMany({}),
  ]);
});

describe("Department management", () => {
  it("lets admins create, update and delete departments while listing publicly", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const patient = await createUser("patient", "Tanvir Ahmed");

    const forbidden = await request(app)
      .post("/api/departments")
      .set("Authorization", await authHeader(patient))
      .send({ name: "Cardiology", description: "Heart care" });

    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post("/api/departments")
      .set("Authorization", await authHeader(admin))
      .send({ name: "Cardiology", description: "Heart care" });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      name: "Cardiology",
      description: "Heart care",
    });

    const list = await request(app).get("/api/departments");
    expect(list.status).toBe(200);
    expect(list.body.data.departments).toHaveLength(1);

    const updated = await request(app)
      .patch(`/api/departments/${created.body.data.id}`)
      .set("Authorization", await authHeader(admin))
      .send({ description: "Interventional cardiology and diagnostics" });

    expect(updated.status).toBe(200);
    expect(updated.body.data.description).toBe(
      "Interventional cardiology and diagnostics",
    );

    const deleted = await request(app)
      .delete(`/api/departments/${created.body.data.id}`)
      .set("Authorization", await authHeader(admin));

    expect(deleted.status).toBe(200);

    const emptyList = await request(app).get("/api/departments");
    expect(emptyList.body.data.departments).toHaveLength(0);
  });
});

describe("Doctor profile and approval flow", () => {
  it("keeps a doctor private until an admin approves the application", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const doctor = await createUser("doctor", "Dr. Ayesha Rahman");
    const department = await DepartmentModel.create({
      name: "Cardiology",
      description: "Heart care",
    });

    const payload = makeProfilePayload(department.id, {
      userId: admin.id,
      verificationStatus: "approved",
      rating: 5,
      rejectionReason: "None",
    });

    const created = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send(payload);

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      userId: doctor.id,
      verificationStatus: "pending",
      rating: 0,
      rejectionReason: null,
    });

    const beforeApproval = await request(app).get("/api/doctors");
    expect(beforeApproval.status).toBe(200);
    expect(beforeApproval.body.data.doctors).toHaveLength(0);
    expect(beforeApproval.body.data.pagination.total).toBe(0);

    const approved = await request(app)
      .patch(`/api/admin/doctors/${created.body.data.id}/approve`)
      .set("Authorization", await authHeader(admin));

    expect(approved.status).toBe(200);
    expect(approved.body.data.verificationStatus).toBe("approved");

    const afterApproval = await request(app).get("/api/doctors");
    expect(afterApproval.status).toBe(200);
    expect(afterApproval.body.data.pagination.total).toBe(1);
    expect(afterApproval.body.data.doctors[0]).toMatchObject({
      id: created.body.data.id,
      name: "Dr. Ayesha Rahman",
      specialty: "Cardiology",
      clinic: "CareSync Heart Centre",
      fee: 1200,
      department: { id: department.id, name: "Cardiology" },
    });
  });

  it("lets doctors edit only their own profile and ignores privileged fields", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const doctorA = await createUser("doctor", "Dr. Ayesha Rahman");
    const doctorB = await createUser("doctor", "Dr. Kamal Hossain");
    const patient = await createUser("patient", "Tanvir Ahmed");
    const department = await DepartmentModel.create({ name: "Cardiology" });

    const profileA = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctorA))
      .send(makeProfilePayload(department.id));
    const profileB = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctorB))
      .send(makeProfilePayload(department.id));

    await request(app)
      .patch(`/api/admin/doctors/${profileA.body.data.id}/approve`)
      .set("Authorization", await authHeader(admin));

    const patientAttempt = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(patient))
      .send(makeProfilePayload(department.id));
    expect(patientAttempt.status).toBe(403);

    const updated = await request(app)
      .patch("/api/doctors/me")
      .set("Authorization", await authHeader(doctorA))
      .send({
        fee: 1500,
        bio: "Updated bio focusing on echocardiography.",
        userId: doctorB.id,
        verificationStatus: "pending",
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data).toMatchObject({
      id: profileA.body.data.id,
      userId: doctorA.id,
      fee: 1500,
      verificationStatus: "approved",
    });

    const otherProfile = await request(app)
      .get("/api/doctors/me")
      .set("Authorization", await authHeader(doctorB));

    expect(otherProfile.status).toBe(200);
    expect(otherProfile.body.data).toMatchObject({
      id: profileB.body.data.id,
      userId: doctorB.id,
      fee: 1200,
      verificationStatus: "pending",
    });
  });

  it("returns a profile to pending when its license changes", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const doctor = await createUser("doctor", "Dr. Nusrat Jahan");
    const department = await DepartmentModel.create({ name: "Medicine" });
    const payload = makeProfilePayload(department.id);

    const created = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send(payload);
    const profileId = created.body.data.id as string;

    await request(app)
      .patch(`/api/admin/doctors/${profileId}/approve`)
      .set("Authorization", await authHeader(admin));

    const changedLicense = await request(app)
      .patch("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send({
        licenseDocument:
          "https://docs.caresync.test/licenses/renewed-license.pdf",
      });

    expect(changedLicense.status).toBe(200);
    expect(changedLicense.body.data.verificationStatus).toBe("pending");

    const hidden = await request(app).get("/api/doctors");
    expect(hidden.body.data.pagination.total).toBe(0);

    const rejected = await request(app)
      .patch(`/api/admin/doctors/${profileId}/reject`)
      .set("Authorization", await authHeader(admin))
      .send({ reason: "The renewed license scan is not legible." });

    expect(rejected.status).toBe(200);
    expect(rejected.body.data).toMatchObject({
      verificationStatus: "rejected",
      rejectionReason: "The renewed license scan is not legible.",
    });

    const missingReason = await request(app)
      .patch(`/api/admin/doctors/${profileId}/reject`)
      .set("Authorization", await authHeader(admin))
      .send({});
    expect(missingReason.status).toBe(400);

    const resubmitted = await request(app)
      .patch("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send({
        licenseDocument:
          "https://docs.caresync.test/licenses/renewed-license-clear.pdf",
      });

    expect(resubmitted.status).toBe(200);
    expect(resubmitted.body.data).toMatchObject({
      verificationStatus: "pending",
      rejectionReason: null,
    });

    await request(app)
      .patch(`/api/admin/doctors/${profileId}/approve`)
      .set("Authorization", await authHeader(admin));
    const visibleAgain = await request(app).get("/api/doctors");
    expect(visibleAgain.body.data.pagination.total).toBe(1);
  });

  it("lets admins list applications and view documents", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const doctor = await createUser("doctor", "Dr. Farhana Islam");
    const department = await DepartmentModel.create({ name: "Dermatology" });
    const payload = makeProfilePayload(department.id);

    const created = await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send(payload);

    const applications = await request(app)
      .get("/api/admin/doctors/applications?status=pending")
      .set("Authorization", await authHeader(admin));

    expect(applications.status).toBe(200);
    expect(applications.body.data.pagination.total).toBe(1);
    expect(applications.body.data.applications[0]).toMatchObject({
      id: created.body.data.id,
      verificationStatus: "pending",
      licenseDocument: payload.licenseDocument,
      user: {
        id: doctor.id,
        name: "Dr. Farhana Islam",
      },
    });

    const documents = await request(app)
      .get(`/api/admin/doctors/${created.body.data.id}/documents`)
      .set("Authorization", await authHeader(admin));

    expect(documents.status).toBe(200);
    expect(documents.body.data).toMatchObject({
      profileId: created.body.data.id,
      registrationNumber: payload.registrationNumber,
      licenseDocument: payload.licenseDocument,
      doctor: {
        id: doctor.id,
        name: "Dr. Farhana Islam",
      },
    });

    const forbidden = await request(app)
      .get("/api/admin/doctors/applications")
      .set("Authorization", await authHeader(doctor));
    expect(forbidden.status).toBe(403);

    const invalidId = await request(app)
      .get("/api/admin/doctors/not-an-id/documents")
      .set("Authorization", await authHeader(admin));
    expect(invalidId.status).toBe(400);
  });
});

describe("Public doctor search", () => {
  it("filters, sorts and paginates approved active doctors only", async () => {
    const cardiology = await DepartmentModel.create({ name: "Cardiology" });
    const medicine = await DepartmentModel.create({ name: "Medicine" });

    const ayesha = await createUser("doctor", "Dr. Ayesha Rahman");
    const kamal = await createUser("doctor", "Dr. Kamal Hossain");
    const nusrat = await createUser("doctor", "Dr. Nusrat Jahan");
    const pendingDoctor = await createUser("doctor", "Dr. Imran Kabir");
    const suspendedDoctor = await createUser(
      "doctor",
      "Dr. Sohana Karim",
      "suspended",
    );

    await DoctorProfileModel.create([
      {
        ...makeProfilePayload(cardiology.id),
        userId: ayesha._id,
        location: "Dhanmondi, Dhaka",
        fee: 1200,
        experience: 8,
        rating: 4.8,
        verificationStatus: "approved",
      },
      {
        ...makeProfilePayload(medicine.id),
        userId: kamal._id,
        specialty: "Internal Medicine",
        location: "Gulshan, Dhaka",
        fee: 800,
        experience: 12,
        rating: 4.5,
        verificationStatus: "approved",
      },
      {
        ...makeProfilePayload(cardiology.id),
        userId: nusrat._id,
        location: "Uttara, Dhaka",
        fee: 1500,
        experience: 5,
        rating: 4.9,
        verificationStatus: "approved",
      },
      {
        ...makeProfilePayload(medicine.id),
        userId: pendingDoctor._id,
        fee: 700,
        verificationStatus: "pending",
      },
      {
        ...makeProfilePayload(cardiology.id),
        userId: suspendedDoctor._id,
        fee: 900,
        verificationStatus: "approved",
      },
    ]);

    const allDoctors = await request(app).get("/api/doctors");
    expect(allDoctors.status).toBe(200);
    expect(allDoctors.body.data.pagination).toMatchObject({
      total: 3,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
    expect(
      allDoctors.body.data.doctors.map((doctor: { name: string }) => doctor.name),
    ).toEqual([
      "Dr. Nusrat Jahan",
      "Dr. Ayesha Rahman",
      "Dr. Kamal Hossain",
    ]);

    const byDepartmentName = await request(app).get(
      "/api/doctors?department=Cardiology",
    );
    expect(byDepartmentName.body.data.pagination.total).toBe(2);

    const byDepartmentId = await request(app).get(
      `/api/doctors?department=${medicine.id}`,
    );
    expect(byDepartmentId.body.data.doctors).toHaveLength(1);
    expect(byDepartmentId.body.data.doctors[0].name).toBe("Dr. Kamal Hossain");

    const byFee = await request(app).get(
      "/api/doctors?minFee=900&maxFee=1400",
    );
    expect(byFee.body.data.doctors).toHaveLength(1);
    expect(byFee.body.data.doctors[0].name).toBe("Dr. Ayesha Rahman");

    const byLocationAndName = await request(app).get(
      "/api/doctors?location=uttara&name=nusrat",
    );
    expect(byLocationAndName.body.data.doctors).toHaveLength(1);
    expect(byLocationAndName.body.data.doctors[0].name).toBe(
      "Dr. Nusrat Jahan",
    );

    const paginated = await request(app).get(
      "/api/doctors?sort=fee_asc&skip=1&limit=1",
    );
    expect(paginated.status).toBe(200);
    expect(paginated.body.data.doctors).toHaveLength(1);
    expect(paginated.body.data.doctors[0].name).toBe("Dr. Ayesha Rahman");
    expect(paginated.body.data.pagination).toMatchObject({
      total: 3,
      page: 2,
      limit: 1,
      totalPages: 3,
      skip: 1,
    });

    const experienceSorted = await request(app).get(
      "/api/doctors?sort=experience_desc",
    );
    expect(experienceSorted.body.data.doctors[0].name).toBe(
      "Dr. Kamal Hossain",
    );

    const invalidRange = await request(app).get(
      "/api/doctors?minFee=2000&maxFee=1000",
    );
    expect(invalidRange.status).toBe(400);

    const invalidSort = await request(app).get("/api/doctors?sort=unknown");
    expect(invalidSort.status).toBe(400);
  });
});

describe("Admin user moderation", () => {
  it("can suspend, reactivate and change a user's role with immediate effect", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const doctor = await createUser("doctor", "Dr. Sabina Chowdhury");
    const department = await DepartmentModel.create({ name: "Neurology" });

    await request(app)
      .post("/api/doctors/me")
      .set("Authorization", await authHeader(doctor))
      .send(makeProfilePayload(department.id));

    await request(app)
      .patch(`/api/admin/doctors/${(await DoctorProfileModel.findOne({ userId: doctor._id }))?.id}/approve`)
      .set("Authorization", await authHeader(admin));

    expect((await request(app).get("/api/doctors")).body.data.pagination.total).toBe(1);

    const suspended = await request(app)
      .patch(`/api/admin/users/${doctor.id}/suspend`)
      .set("Authorization", await authHeader(admin));
    expect(suspended.status).toBe(200);
    expect(suspended.body.data.status).toBe("suspended");

    expect((await request(app).get("/api/doctors")).body.data.pagination.total).toBe(0);
    const blocked = await request(app)
      .get("/api/doctors/me")
      .set("Authorization", await authHeader(doctor));
    expect(blocked.status).toBe(403);

    const reactivated = await request(app)
      .patch(`/api/admin/users/${doctor.id}/reactivate`)
      .set("Authorization", await authHeader(admin));
    expect(reactivated.status).toBe(200);
    expect(reactivated.body.data.status).toBe("active");
    expect((await request(app).get("/api/doctors")).body.data.pagination.total).toBe(1);

    const roleChanged = await request(app)
      .patch(`/api/admin/users/${doctor.id}/role`)
      .set("Authorization", await authHeader(admin))
      .send({ role: "patient" });
    expect(roleChanged.status).toBe(200);
    expect(roleChanged.body.data.role).toBe("patient");

    expect((await request(app).get("/api/doctors")).body.data.pagination.total).toBe(0);
    const noLongerDoctor = await request(app)
      .get("/api/doctors/me")
      .set("Authorization", await authHeader(doctor));
    expect(noLongerDoctor.status).toBe(403);

    const invalidRole = await request(app)
      .patch(`/api/admin/users/${doctor.id}/role`)
      .set("Authorization", await authHeader(admin))
      .send({ role: "superadmin" });
    expect(invalidRole.status).toBe(400);

    const unknownUser = await request(app)
      .patch(`/api/admin/users/${new mongoose.Types.ObjectId()}/suspend`)
      .set("Authorization", await authHeader(admin));
    expect(unknownUser.status).toBe(404);
  });

  it("blocks an admin from demoting themselves but allows changing another admin", async () => {
    const admin = await createUser("admin", "CareSync Admin");
    const secondAdmin = await createUser("admin", "Second Admin");

    const selfDemotion = await request(app)
      .patch(`/api/admin/users/${admin.id}/role`)
      .set("Authorization", await authHeader(admin))
      .send({ role: "patient" });

    expect(selfDemotion.status).toBe(400);
    expect(selfDemotion.body).toMatchObject({
      success: false,
      message:
        "Admin cannot demote themselves. Ask another admin to change your role.",
    });

    const otherAdminChange = await request(app)
      .patch(`/api/admin/users/${secondAdmin.id}/role`)
      .set("Authorization", await authHeader(admin))
      .send({ role: "patient" });

    expect(otherAdminChange.status).toBe(200);
    expect(otherAdminChange.body.data.role).toBe("patient");
  });
});

describe("Support tickets", () => {
  it("creates a ticket for the authenticated user and ignores a client userId", async () => {
    const patient = await createUser("patient", "Tanvir Ahmed");
    const other = await createUser("patient", "Sadia Islam");

    const unauthorized = await request(app)
      .post("/api/support-tickets")
      .send({
        subject: "Appointment reschedule",
        message: "I need to move tomorrow's appointment to Friday afternoon.",
      });
    expect(unauthorized.status).toBe(401);

    const created = await request(app)
      .post("/api/support-tickets")
      .set("Authorization", await authHeader(patient))
      .send({
        subject: "Appointment reschedule",
        message: "I need to move tomorrow's appointment to Friday afternoon.",
        category: "appointment",
        userId: other.id,
      });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      userId: patient.id,
      subject: "Appointment reschedule",
      category: "appointment",
      status: "open",
    });

    const invalid = await request(app)
      .post("/api/support-tickets")
      .set("Authorization", await authHeader(patient))
      .send({ subject: "Hi", message: "Too short" });
    expect(invalid.status).toBe(400);
  });
});
