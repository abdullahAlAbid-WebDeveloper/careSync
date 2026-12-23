async function seed() {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;

  if (!email || !password) {
    console.error(
      "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD must be set in .env.local"
    );
    process.exit(1);
  }

  try {
    const response = await fetch(`${baseUrl}/api/auth/sign-up/email`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        name: "CareSync Admin",
        role: "admin",
      }),
    });

    const data = await response.json();

    if (response.ok) {
      console.log("Admin user seeded successfully:", data.user?.id);
    } else if (
      data.message?.includes("already exists") ||
      data.message?.includes("Already exists")
    ) {
      console.log("Admin user already exists");
    } else {
      console.error("Failed to seed admin:", data);
      process.exit(1);
    }
  } catch (error) {
    console.error("Seed script error:", error);
    process.exit(1);
  }
}

seed();