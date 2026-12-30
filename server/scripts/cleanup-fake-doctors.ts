// MongoDB cleanup script: Remove fake/test doctors from production
// Run with: npx ts-node --project tsconfig.json cleanup-fake-doctors.ts
// Or: mongosh directly with the script logic

import { MongoClient } from "mongodb";
import { config } from "../src/config/env";

// Identify fake doctors by name patterns and suspicious bios
const FAKE_DOCTOR_NAMES = [
  "Na na an na na",
  "Dr. Test Doctor",
  "Abdullah al Abid", // lorem ipsum entries
];

const SUSPICIOUS_BIOS = [
  /Cupiditat/,
  /explicabo Vel voluptatum/,
  /Sapiente ullamco/,
  /Aliqua Est/i,
];

async function cleanup() {
  const client = new MongoClient(process.env.MONGODB_URI || "mongodb://localhost:27017");
  
  try {
    await client.connect();
    const db = client.db();
    const doctorsCollection = db.collection("doctors");
    const usersCollection = db.collection("users");

    // Find fake doctors
    const fakeDoctors = await doctorsCollection.find({
      name: { $in: FAKE_DOCTOR_NAMES }
    }).toArray();

    console.log("Found fake doctors to remove:");
    fakeDoctors.forEach(d => console.log(`  - ${d.name} (id: ${d.id})`));

    // Also remove doctors with suspicious bios
    const allDoctors = await doctorsCollection.find({}).toArray();
    const suspiciousDocs = allDoctors.filter(d => 
      SUSPICIOUS_BIOS.some(regex => regex.test(d.bio || ""))
    );

    console.log("\nFound doctors with suspicious bios:");
    suspiciousDocs.forEach(d => console.log(`  - ${d.name} (id: ${d.id})`));

    // Remove from doctors collection
    if (fakeDoctors.length > 0) {
      const result1 = await doctorsCollection.deleteMany({
        name: { $in: FAKE_DOCTOR_NAMES }
      });
      console.log(`\nRemoved ${result1.deletedCount} fake doctors from "doctors" collection`);
    }

    // Remove suspicious bio doctors
    if (suspiciousDocs.length > 0) {
      const result2 = await doctorsCollection.deleteMany({
        bio: { $regex: SUSPICIOUS_BIOS.join("|"), $options: "i" }
      });
      console.log(`Removed ${result2.deletedCount} doctors with suspicious bios`);
    }

    // Also clean up any user records that only exist for these fake doctors
    for (const fakeName of FAKE_DOCTOR_NAMES) {
      const user = await usersCollection.findOne({ email: `${fakeName.toLowerCase().replace(/[^a-z0-9]/g, "")}@test.com` });
      if (user) {
        await usersCollection.deleteOne({ _id: user._id });
        console.log(`Removed user record for: ${fakeName}`);
      }
    }

    console.log("\n✅ Cleanup complete. Verifying remaining doctors...");
    const remaining = await doctorsCollection.countDocuments({});
    console.log(`Remaining doctors in database: ${remaining}`);

    // Show sample of remaining doctors
    const samples = await doctorsCollection.find({})
      .limit(5)
      .toArray();
    console.log("\nSample remaining doctors:");
    samples.forEach(d => console.log(`  - ${d.name}: ${d.specialty}, Fee: $${d.fee}, Rating: ${d.rating}`));

  } catch (error) {
    console.error("❌ Cleanup failed:", error);
    process.exit(1);
  } finally {
    await client.close();
  }
}

cleanup();