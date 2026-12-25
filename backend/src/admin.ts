import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { emailAddress, passwordHash, validPassword } from "./credentials.ts";

const email = emailAddress(process.env.ADMIN_EMAIL);
const password = process.env.ADMIN_PASSWORD;
if (!email || !validPassword(password)) {
  throw new Error("Provide ADMIN_EMAIL and ADMIN_PASSWORD (12 characters minimum, 72 bytes maximum).");
}
const db = new PrismaClient();
try {
  await db.user.create({ data: { email, passwordHash: await passwordHash(password), role: "SUPER_ADMIN" } });
  console.log("Administrator created.");
} finally {
  await db.$disconnect();
}
