import { db, usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";

async function seed() {
  const existing = await db.select().from(usersTable).where(eq(usersTable.email, "manager@support.com"));
  
  if (existing.length === 0) {
    const password = await bcrypt.hash("manager123", 10);
    await db.insert(usersTable).values({
      name: "Manager",
      email: "manager@support.com",
      password,
      role: "manager",
      isOnline: false,
    });
    console.log("✓ Manager account created: manager@support.com / manager123");
  } else {
    console.log("✓ Manager account already exists");
  }

  const agentExists = await db.select().from(usersTable).where(eq(usersTable.email, "agent1@support.com"));
  if (agentExists.length === 0) {
    const password = await bcrypt.hash("agent123", 10);
    await db.insert(usersTable).values({
      name: "Agent One",
      email: "agent1@support.com",
      password,
      role: "agent",
      isOnline: false,
    });
    console.log("✓ Demo agent created: agent1@support.com / agent123");
  }

  process.exit(0);
}

seed().catch((e) => { console.error(e); process.exit(1); });
