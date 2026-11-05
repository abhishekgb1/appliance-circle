import { Router } from "express";
import type { Response } from "express";
import crypto from "node:crypto";
import { eq } from "drizzle-orm";
import { db, usersTable, sessionsTable } from "@workspace/db";
import { createSession, getSessionUser, hash, hashPassword, requireUser, SESSION_COOKIE, verifyPassword } from "../lib/auth";
import { z } from "zod";

const router = Router();
const credentials = z.object({ email: z.string().email().transform((value) => value.toLowerCase()), password: z.string().min(8) });
const signup = credentials.extend({ name: z.string().trim().min(2).max(80) });

async function ensureConfiguredAdmin() {
  const email = process.env.ADMIN_EMAIL?.toLowerCase();
  const passwordHash = process.env.ADMIN_PASSWORD_HASH
    ?? (process.env.ADMIN_PASSWORD ? hashPassword(process.env.ADMIN_PASSWORD) : undefined);
  if (!email || !passwordHash) return;
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, email)).limit(1);
  if (!existing) {
    await db.insert(usersTable).values({ id: crypto.randomUUID(), email, passwordHash, name: "Administrator", role: "admin" });
  } else {
    await db.update(usersTable).set({ passwordHash, role: "admin", active: true }).where(eq(usersTable.email, email));
  }
}

function setSession(res: Response, token: string) {
  res.cookie(SESSION_COOKIE, token, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", maxAge: 7 * 24 * 60 * 60 * 1000, path: "/" });
}

router.post("/signup", async (req, res): Promise<void> => {
  const parsed = signup.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter a name, valid email, and password of at least 8 characters." }); return; }
  if (parsed.data.email === process.env.ADMIN_EMAIL?.trim().toLowerCase()) {
    res.status(409).json({ error: "This email is reserved for the configured administrator. Sign in with the administrator credentials." });
    return;
  }
  const [existing] = await db.select({ id: usersTable.id }).from(usersTable).where(eq(usersTable.email, parsed.data.email)).limit(1);
  if (existing) { res.status(409).json({ error: "An account with that email already exists." }); return; }
  const user = { id: crypto.randomUUID(), email: parsed.data.email, name: parsed.data.name, role: "customer" as const };
  await db.insert(usersTable).values({ ...user, passwordHash: hashPassword(parsed.data.password) });
  setSession(res, await createSession(user));
  res.status(201).json(user);
});

router.post("/login", async (req, res): Promise<void> => {
  await ensureConfiguredAdmin();
  const parsed = credentials.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: "Enter a valid email and password." }); return; }
  const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const [user] = await db.select().from(usersTable).where(eq(usersTable.email, parsed.data.email)).limit(1);
  const isConfiguredAdmin = user?.role === "admin"
    && Boolean(configuredAdminEmail)
    && parsed.data.email === configuredAdminEmail;
  if (!user || !user.active || (user.role === "admin" && !isConfiguredAdmin) || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: "Email or password is incorrect." });
    return;
  }
  const safeUser = { id: user.id, email: user.email, name: user.name, role: user.role as "admin" | "customer" };
  setSession(res, await createSession(safeUser));
  res.json(safeUser);
});

router.get("/me", requireUser, (req, res) => res.json(res.locals.user));
router.post("/logout", async (req, res): Promise<void> => {
  const token = req.cookies?.[SESSION_COOKIE];
  if (token) await db.delete(sessionsTable).where(eq(sessionsTable.tokenHash, hash(token)));
  res.clearCookie(SESSION_COOKIE, { httpOnly: true, sameSite: process.env.NODE_ENV === "production" ? "none" : "lax", secure: process.env.NODE_ENV === "production", path: "/" });
  res.status(204).send();
});

export default router;
