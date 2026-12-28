import {qrType} from "./reminders.ts";
import {subscriptionRoutes,withinSubscription} from "./subscriptions.ts";
import {adminReminders,reminderSettings} from "./reminder-routes.ts";
import { publicJoin } from "./trials.ts";
import { memberRoutes } from "./members.ts";
import { Router, type Request, type RequestHandler } from "express";
import { Prisma, type PrismaClient, type Role } from "@prisma/client";
import { rateLimit } from "express-rate-limit";
import { compare } from "bcryptjs";
import { parse } from "cookie";
import { SignJWT, jwtVerify, errors } from "jose";
import { emailAddress, validPassword, passwordHash } from "./credentials.ts";

const lifetime = 8 * 60 * 60;
const cookie = "gym_session";
const gymFields = { subscription:true, joinCode:true, id: true, name: true, active: true, settings: true };
const identity = { id: true, role: true, email: true, active: true, gymId: true, gym: { select: gymFields } };
type Identity = Prisma.UserGetPayload<{ select: typeof identity }>;

function enabled(user: Identity) {
  return user.active && (user.role === "SUPER_ADMIN" || (user.gym?.active === true && withinSubscription(user.gym.subscription)));
}

export function authRoutes(db: PrismaClient, secret: string) {
  if (secret.length < 32) throw new Error("Set a random JWT_SECRET of at least 32 characters");
  const key = new TextEncoder().encode(secret);
  const options = { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax" as const, path: "/" };
  const router = Router();
  const dummyHash = passwordHash(crypto.randomUUID());

  async function token(req: Request) {
    const value = parse(req.headers.cookie ?? "")[cookie];
    if (!value) return;
    try {
      const { payload } = await jwtVerify(value, key, {
        algorithms: ["HS256"], issuer: "gym-api", requiredClaims: ["sub", "jti", "exp"],
      });
      return payload;
    } catch (error) {
      if (!(error instanceof errors.JOSEError)) throw error;
    }
  }

  function authorize(role?: Role): RequestHandler {
    return async (req, res, next) => {
      const claims = await token(req);
      const session = claims?.jti && await db.session.findUnique({
        where: { id: claims.jti }, select: { expiresAt: true, user: { select: identity } },
      });
      if (!session || session.expiresAt <= new Date() || session.user.id !== claims?.sub || !enabled(session.user)) {
        res.status(401).json({ error: "Please sign in again." });
        return;
      }
      if (role && session.user.role !== role) {
        res.status(403).json({ error: "Access denied." });
        return;
      }
      res.locals.user = session.user;
      next();
    };
  }

  router.use((_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  router.use((req, res, next) => {
    if (["POST", "PATCH", "DELETE", "PUT"].includes(req.method) &&
        (!req.is("application/json") || req.get("sec-fetch-site") === "cross-site")) {
      res.status(403).json({ error: "Use a same-origin JSON request." });
      return;
    }
    next();
  });

  const limit = rateLimit({
    windowMs: 15 * 60_000, limit: 10, skipSuccessfulRequests: true,
    message: { error: "Too many attempts. Try again in 15 minutes." },
  });
  router.post("/auth/login", limit, async (req, res) => {
    const email = emailAddress(req.body?.email);
    const password = req.body?.password;
    const user = email && validPassword(password) ? await db.user.findUnique({
      where: { email }, select: { ...identity, passwordHash: true },
    }) : null;
    const matches = await compare(validPassword(password) ? password : "", user?.passwordHash ?? await dummyHash);
    if (!user || !matches || !enabled(user)) {
      res.status(401).json({ error: "Check your credentials or contact the administrator." });
      return;
    }
    const exp = Math.floor(Date.now() / 1000) + lifetime;
    const previous = await token(req);
    const [, session] = await db.$transaction([
      db.session.deleteMany({ where: { OR: [
        { expiresAt: { lte: new Date() } }, ...(previous?.jti ? [{ id: previous.jti }] : []),
      ] } }),
      db.session.create({ data: { userId: user.id, expiresAt: new Date(exp * 1000) } }),
    ]);
    const jwt = await new SignJWT({}).setProtectedHeader({ alg: "HS256" })
      .setSubject(user.id).setJti(session.id).setIssuer("gym-api").setIssuedAt().setExpirationTime(exp).sign(key);
    res.cookie(cookie, jwt, { ...options, maxAge: lifetime * 1000 }).json({ role: user.role });
  });

  router.post("/auth/logout", async (req, res) => {
    const claims = await token(req);
    if (claims?.jti) await db.session.deleteMany({ where: { id: claims.jti } });
    res.clearCookie(cookie, options).sendStatus(204);
  });
  router.get("/auth/me", authorize(), (_req, res) => res.json(res.locals.user));
  router.get("/gym", authorize("GYM_OWNER"), (_req, res) => {
    const user: Identity = res.locals.user;
    res.json(user.gym);
  });

  router.get("/subscription/payment-qr", authorize(), async (_req, res) => {
    const settings = await db.platformPaymentSettings.findUnique({where:{id:1}});
    const image = settings && Buffer.from(settings.qr);
    res.json({image: image ? `data:${qrType(image)};base64,${image.toString("base64")}` : null});
  });
  router.use("/join",publicJoin(db));
  router.use("/owner", authorize("GYM_OWNER"), reminderSettings(db), memberRoutes(db));
  router.use("/admin", authorize("SUPER_ADMIN"));
  router.put("/admin/payment-qr", async (req, res) => {
    const data = req.body?.qr;
    const image = typeof data === "string" ? Buffer.from(data, "base64") : null;
    if (!image || image.length > 1024 * 1024 || !qrType(image)) {
      return void res.status(400).json({error:"Choose a PNG or JPEG up to 1 MB."});
    }
    await db.platformPaymentSettings.upsert({where:{id:1}, create:{id:1,qr:image}, update:{qr:image}});
    res.json({saved:true});
  });
  router.use("/admin/reminders",adminReminders(db));
  router.use("/admin/subscriptions",subscriptionRoutes(db));
  const listing = { ...gymFields, users: { select: { email: true } } };
  router.get("/admin/gyms", async (_req, res) => {
    res.json(await db.gym.findMany({ select: listing, orderBy: { createdAt: "desc" } }));
  });
  router.post("/admin/gyms", async (req, res) => {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = emailAddress(req.body?.email);
    const password = req.body?.password;
    if (!name || name.length > 100 || !email || !validPassword(password)) {
      res.status(400).json({ error: "Enter a gym name, owner email and password (12+ characters, up to 72 bytes)." });
      return;
    }
    try {
      const gym = await db.gym.create({
        data: { name, settings: { create: {} }, users: { create: {
          role: "GYM_OWNER", email, passwordHash: await passwordHash(password),
        } } }, select: listing,
      });
      res.status(201).json(gym);
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
      res.status(409).json({ error: "This email already has an account." });
    }
  });
  router.patch("/admin/gyms/:id", async (req, res) => {
    const id = req.params.id;
    const active = req.body?.active;
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id) || typeof active !== "boolean") {
      res.status(400).json({ error: "Invalid gym ID or status." });
      return;
    }
    const updated = await db.$transaction(async tx => {
      const result = await tx.gym.updateMany({ where: { id }, data: { active } });
      if (!active) await tx.session.deleteMany({ where: { user: { gymId: id } } });
      return result.count;
    });
    if (!updated) return void res.status(404).json({ error: "Gym not found." });
    res.json({ id, active });
  });
  return router;
}
