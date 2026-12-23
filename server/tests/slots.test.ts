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
import { SlotModel } from "../src/modules/slots/slot.model.js";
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
  const token = await ctx.signToken(user._id.toString(), { role: "operator" });
  return `Bearer ${token}`;
}

async function createOperator(options: {
  departmentId: string;
  name?: string;
  fee?: number;
  clinic?: string;
  verificationStatus?: "pending" | "approved" | "rejected";
  status?: UserStatus;
}) {
  const suffix = new mongoose.Types.ObjectId().toString();
  const name = options.name ?? "Dr. Ayesha Rahman";
  const role = "operator";

  const user = await UserModel.create({
    name,
    email: `${role}-${suffix}@caresync.test`,
    role,
    status: options.status ?? "active",
  });

  const profile = await DoctorProfileModel.create({
    userId: user._id,
    departmentId: options.departmentId,
    specialty: "Cardiology",
    clinic: options.clinic ?? "CareSync Heart Centre",
    location: "Dhanmondi, Dhaka",
    fee: options.fee ?? 1200,
    registrationNumber: `BMDC-${suffix}`,
    licenseDocument: `https://docs.caresync.test/licenses/${suffix}.pdf`,
    experience: 8,
    bio: "Consultant cardiologist.",
    verificationStatus: options.verificationStatus ?? "approved",
    rating: 4.8,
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
    SlotModel.deleteMany({}),
  ]);
});

describe("Slot creation", () => {
  it("derives doctor, clinic and fee from the authenticated profile and stores UTC", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user, profile } = await createOperator({
      departmentId: department.id,
      name: "Dr. Ayesha Rahman",
      fee: 1200,
      clinic: "CareSync Heart Centre",
    });
    const patient = await createUser("patient", "Tanvir Ahmed");
    const fakeDoctorId = new mongoose.Types.ObjectId().toString();

    const unauthorized = await request(app)
      .post("/api/slots")
      .set("Authorization", (await ctx.signToken(patient.id)) ? `Bearer ${await ctx.signToken(patient.id)}` : "")
      .send({
        startAt: "2030-12-24T18:00:00+06:00",
        endAt: "2030-12-24T19:00:00+06:00",
        mode: "online",
      });
    expect(unauthorized.status).toBe(403);

    const created = await request(app)
      .post("/api/slots")
      .set("Authorization", await authHeader(user))
      .send({
        startAt: "2030-12-24T18:00:00+06:00",
        endAt: "2030-12-24T19:00:00+06:00",
        mode: "online",
        doctorId: fakeDoctorId,
        clinic: "Fake Clinic",
        doctorName: "Fake Doctor",
        fee: 1,
        status: "booked",
      });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({
      doctorId: profile.id,
      doctorName: "Dr. Ayesha Rahman",
      clinic: "CareSync Heart Centre",
      fee: 1200,
      mode: "online",
      status: "open",
      holdExpiresAt: null,
      startAt: "2030-12-24T12:00:00.000Z",
      endAt: "2030-12-24T13:00:00.000Z",
      startAtDhaka: "2030-12-24 18:00 +06:00",
      endAtDhaka: "2030-12-24 19:00 +06:00",
      timezone: "Asia/Dhaka",
    });

    const stored = await SlotModel.findById(created.body.data.id).lean();
    expect(stored?.startAt.toISOString()).toBe("2030-12-24T12:00:00.000Z");
    expect(stored?.endAt.toISOString()).toBe("2030-12-24T13:00:00.000Z");

    const mySlots = await request(app)
      .get("/api/slots/me")
      .set("Authorization", await authHeader(user));
    expect(mySlots.status).toBe(200);
    expect(mySlots.body.data.slots).toHaveLength(1);
    expect(mySlots.body.data.slots[0].startAtDhaka).toBe(
      "2030-12-24 18:00 +06:00",
    );
  });

  it("rejects past times and end times that are not after the start", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user } = await createOperator({ departmentId: department.id });
    const header = await authHeader(user);

    const past = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2020-01-01T10:00:00.000Z",
        endAt: "2020-01-01T11:00:00.000Z",
        mode: "online",
      });
    expect(past.status).toBe(400);
    expect(past.body).toMatchObject({
      success: false,
      message: "Slot start time must be in the future",
    });

    const reversed = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T11:00:00.000Z",
        endAt: "2030-12-24T10:00:00.000Z",
        mode: "online",
      });
    expect(reversed.status).toBe(400);
    expect(reversed.body).toMatchObject({
      success: false,
      message: "Slot end time must be after start time",
    });

    const equal = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T10:00:00.000Z",
        endAt: "2030-12-24T10:00:00.000Z",
        mode: "online",
      });
    expect(equal.status).toBe(400);
  });
});

describe("Slot overlap and concurrency", () => {
  it("rejects overlaps and allows back-to-back slots", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user, profile } = await createOperator({
      departmentId: department.id,
    });
    const header = await authHeader(user);

    const base = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T10:00:00.000Z",
        endAt: "2030-12-24T11:00:00.000Z",
        mode: "in-person",
      });
    expect(base.status).toBe(201);

    const overlappingRanges = [
      ["2030-12-24T09:30:00.000Z", "2030-12-24T10:30:00.000Z"],
      ["2030-12-24T10:30:00.000Z", "2030-12-24T11:30:00.000Z"],
      ["2030-12-24T10:15:00.000Z", "2030-12-24T10:45:00.000Z"],
      ["2030-12-24T09:00:00.000Z", "2030-12-24T12:00:00.000Z"],
    ];

    for (const [startAt, endAt] of overlappingRanges) {
      const response = await request(app)
        .post("/api/slots")
        .set("Authorization", header)
        .send({ startAt, endAt, mode: "online" });

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({
        success: false,
        message: "Slot overlaps an existing slot",
      });
    }

    const before = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T09:00:00.000Z",
        endAt: "2030-12-24T10:00:00.000Z",
        mode: "online",
      });
    expect(before.status).toBe(201);

    const after = await request(app)
      .post("/api/slots")
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T11:00:00.000Z",
        endAt: "2030-12-24T12:00:00.000Z",
        mode: "online",
      });
    expect(after.status).toBe(201);

    const otherOperator = await createOperator({
      departmentId: department.id,
      name: "Dr. Kamal Hossain",
      fee: 900,
    });
    const otherDoctorSameTime = await request(app)
      .post("/api/slots")
      .set("Authorization", await authHeader(otherOperator.user))
      .send({
        startAt: "2030-12-24T10:00:00.000Z",
        endAt: "2030-12-24T11:00:00.000Z",
        mode: "online",
      });
    expect(otherDoctorSameTime.status).toBe(201);
    expect(await SlotModel.countDocuments({ doctorId: profile._id })).toBe(3);
  });

  it("lets only one of two simultaneous overlapping requests succeed", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user, profile } = await createOperator({
      departmentId: department.id,
    });
    const header = await authHeader(user);

    const [first, second] = await Promise.all([
      request(app).post("/api/slots").set("Authorization", header).send({
        startAt: "2030-12-24T14:00:00.000Z",
        endAt: "2030-12-24T15:00:00.000Z",
        mode: "online",
      }),
      request(app).post("/api/slots").set("Authorization", header).send({
        startAt: "2030-12-24T14:30:00.000Z",
        endAt: "2030-12-24T15:30:00.000Z",
        mode: "in-person",
      }),
    ]);

    const statuses = [first.status, second.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
    expect(await SlotModel.countDocuments({ doctorId: profile._id })).toBe(1);
  });
});

describe("Slot editing and deletion", () => {
  it("blocks editing and deleting held or booked slots and checks ownership", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const { user, profile } = await createOperator({
      departmentId: department.id,
    });
    const header = await authHeader(user);

    const create = (startAt: string, endAt: string) =>
      request(app)
        .post("/api/slots")
        .set("Authorization", header)
        .send({ startAt, endAt, mode: "online" });

    const held = await create(
      "2030-12-24T09:00:00.000Z",
      "2030-12-24T10:00:00.000Z",
    );
    const booked = await create(
      "2030-12-24T10:00:00.000Z",
      "2030-12-24T11:00:00.000Z",
    );
    const open = await create(
      "2030-12-24T11:00:00.000Z",
      "2030-12-24T12:00:00.000Z",
    );

    await SlotModel.updateOne(
      { _id: held.body.data.id },
      {
        $set: {
          status: "held",
          holdExpiresAt: new Date("2030-12-24T08:30:00.000Z"),
        },
      },
    );
    await SlotModel.updateOne(
      { _id: booked.body.data.id },
      { $set: { status: "booked" } },
    );

    const editHeld = await request(app)
      .patch(`/api/slots/${held.body.data.id}`)
      .set("Authorization", header)
      .send({ mode: "in-person" });
    expect(editHeld.status).toBe(409);
    expect(editHeld.body.message).toBe(
      "Held or booked slots cannot be edited",
    );

    const deleteHeld = await request(app)
      .delete(`/api/slots/${held.body.data.id}`)
      .set("Authorization", header);
    expect(deleteHeld.status).toBe(409);
    expect(deleteHeld.body.message).toBe(
      "Held or booked slots cannot be deleted",
    );

    const editBooked = await request(app)
      .patch(`/api/slots/${booked.body.data.id}`)
      .set("Authorization", header)
      .send({ mode: "in-person" });
    expect(editBooked.status).toBe(409);

    const deleteBooked = await request(app)
      .delete(`/api/slots/${booked.body.data.id}`)
      .set("Authorization", header);
    expect(deleteBooked.status).toBe(409);

    const overlappingEdit = await request(app)
      .patch(`/api/slots/${open.body.data.id}`)
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T09:30:00.000Z",
        endAt: "2030-12-24T10:30:00.000Z",
      });
    expect(overlappingEdit.status).toBe(409);

    const reversedEdit = await request(app)
      .patch(`/api/slots/${open.body.data.id}`)
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T13:00:00.000Z",
        endAt: "2030-12-24T12:00:00.000Z",
      });
    expect(reversedEdit.status).toBe(400);

    const validEdit = await request(app)
      .patch(`/api/slots/${open.body.data.id}`)
      .set("Authorization", header)
      .send({
        startAt: "2030-12-24T13:00:00.000Z",
        endAt: "2030-12-24T14:00:00.000Z",
        mode: "in-person",
      });
    expect(validEdit.status).toBe(200);
    expect(validEdit.body.data).toMatchObject({
      mode: "in-person",
      startAt: "2030-12-24T13:00:00.000Z",
      startAtDhaka: "2030-12-24 19:00 +06:00",
    });

    const otherOperator = await createOperator({
      departmentId: department.id,
      name: "Dr. Kamal Hossain",
    });
    const foreignEdit = await request(app)
      .patch(`/api/slots/${open.body.data.id}`)
      .set("Authorization", await authHeader(otherOperator.user))
      .send({ mode: "online" });
    expect(foreignEdit.status).toBe(404);

    const foreignDelete = await request(app)
      .delete(`/api/slots/${open.body.data.id}`)
      .set("Authorization", await authHeader(otherOperator.user));
    expect(foreignDelete.status).toBe(404);

    const deleted = await request(app)
      .delete(`/api/slots/${open.body.data.id}`)
      .set("Authorization", header);
    expect(deleted.status).toBe(200);

    const counts = await SlotModel.countDocuments({
      doctorId: profile._id,
    });
    expect(counts).toBe(2);
  });
});

describe("Public doctor slots", () => {
  it("lists only open future slots for approved active doctors", async () => {
    const department = await DepartmentModel.create({ name: "Cardiology" });
    const approved = await createOperator({
      departmentId: department.id,
      name: "Dr. Ayesha Rahman",
      verificationStatus: "approved",
    });
    const approvedHeader = await authHeader(approved.user);

    const open = await request(app)
      .post("/api/slots")
      .set("Authorization", approvedHeader)
      .send({
        startAt: "2030-12-24T18:00:00+06:00",
        endAt: "2030-12-24T19:00:00+06:00",
        mode: "online",
      });
    await request(app)
      .post("/api/slots")
      .set("Authorization", approvedHeader)
      .send({
        startAt: "2030-12-24T19:00:00+06:00",
        endAt: "2030-12-24T20:00:00+06:00",
        mode: "in-person",
      });
    await SlotModel.updateOne(
      { _id: open.body.data.id },
      { $set: { status: "held", holdExpiresAt: new Date("2030-12-23T10:00:00.000Z") } },
    );

    const list = await request(app).get(
      `/api/doctors/${approved.profile.id}/slots`,
    );
    expect(list.status).toBe(200);
    expect(list.body.data.slots).toHaveLength(1);
    expect(list.body.data.slots[0]).toMatchObject({
      mode: "in-person",
      status: "open",
      startAtDhaka: "2030-12-24 19:00 +06:00",
    });

    const pending = await createOperator({
      departmentId: department.id,
      verificationStatus: "pending",
    });
    const pendingSlots = await request(app).get(
      `/api/doctors/${pending.profile.id}/slots`,
    );
    expect(pendingSlots.status).toBe(404);

    const suspended = await createOperator({
      departmentId: department.id,
      status: "suspended",
    });
    const suspendedSlots = await request(app).get(
      `/api/doctors/${suspended.profile.id}/slots`,
    );
    expect(suspendedSlots.status).toBe(404);

    const invalidId = await request(app).get("/api/doctors/not-an-id/slots");
    expect(invalidId.status).toBe(400);
  });
});
