import {whatsappWebhook} from "./reminder-routes.ts";
import {reminderCron} from "./reminders.ts";
import { authRoutes } from "./auth.ts";
import "dotenv/config";
import { PrismaClient } from "@prisma/client";
import { createApp } from "./app.ts";

if (!process.env.DATABASE_URL) throw new Error("Set DATABASE_URL in backend/.env");
const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");

const prisma = new PrismaClient();
const app = createApp(async () => {
  await prisma.$queryRaw`SELECT 1`;
}, authRoutes(prisma, process.env.JWT_SECRET ?? ""), whatsappWebhook(prisma));
const reminders = reminderCron(prisma);
const server = app.listen(port, "127.0.0.1", () => {
  console.log(`API listening on http://127.0.0.1:${port}`);
});
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {void reminders.stop(); server.close(() => void prisma.$disconnect());});
}
