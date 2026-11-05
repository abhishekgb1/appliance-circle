import crypto from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import { and, eq, gt } from "drizzle-orm";
import { db, sessionsTable, usersTable } from "@workspace/db";

const SESSION_COOKIE = "appliance_circle_session";
const SESSION_DAYS = 7;

export type AuthUser = {
  id: string;
  email: string;
  name: string;
  role: "admin" | "customer";
};

function hash(value: string) {
  return crypto.createHash("sha256").update(value).digest("hex");
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const derived = crypto.scryptSync(password, salt, 64);
  return `${salt.toString("hex")}:${derived.toString("hex")}`;
}

export function verifyPassword(password: string, encoded: string): boolean {
  const [saltHex, hashHex] = encoded.split(":");
  if (!saltHex || !hashHex) return false;
  const expected = crypto.scryptSync(password, Buffer.from(saltHex, "hex"), 64);
  const actual = Buffer.from(hashHex, "hex");
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export async function createSession(user: AuthUser): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.insert(sessionsTable).values({ tokenHash: hash(token), userId: user.id, expiresAt });
  return token;
}

export async function getSessionUser(req: Request): Promise<AuthUser | null> {
  const token = req.cookies?.[SESSION_COOKIE];
  if (!token) return null;
  const [row] = await db.select({
    id: usersTable.id,
    email: usersTable.email,
    name: usersTable.name,
    role: usersTable.role,
  }).from(sessionsTable).innerJoin(usersTable, eq(sessionsTable.userId, usersTable.id))
    .where(and(eq(sessionsTable.tokenHash, hash(token)), gt(sessionsTable.expiresAt, new Date()), eq(usersTable.active, true)))
    .limit(1);
  if (!row || (row.role !== "admin" && row.role !== "customer")) return null;
  return { ...row, role: row.role };
}

export async function requireUser(req: Request, res: Response, next: NextFunction) {
  const user = await getSessionUser(req);
  if (!user) {
    res.status(401).json({ error: "Sign in required." });
    return;
  }
  res.locals.user = user;
  next();
}

export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  await requireUser(req, res, () => {
    const configuredAdminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const user = res.locals.user as AuthUser;
    if (!configuredAdminEmail || user.role !== "admin" || user.email.toLowerCase() !== configuredAdminEmail) {
      res.status(403).json({ error: "Administrator access required." });
      return;
    }
    next();
  });
}

export { SESSION_COOKIE, hash };
