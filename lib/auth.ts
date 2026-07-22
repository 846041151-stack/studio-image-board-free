import { and, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { sessions, users } from "@/db/schema";

const COOKIE = "studio_session";
const SESSION_MS = 1000 * 60 * 60 * 24 * 14;

export type SessionUser = { id: string; email: string; displayName: string; role: "admin" | "member" };

function bytes(count: number) { const out = new Uint8Array(count); crypto.getRandomValues(out); return out; }
function hex(bytes: Uint8Array) { return [...bytes].map((x) => x.toString(16).padStart(2, "0")).join(""); }
async function digest(value: string) { return hex(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)))); }

export async function hashPassword(password: string, salt = hex(bytes(16))) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt: new TextEncoder().encode(salt), iterations: 310000 }, key, 256);
  return { salt, hash: hex(new Uint8Array(bits)) };
}
export async function verifyPassword(password: string, salt: string, expected: string) {
  const actual = (await hashPassword(password, salt)).hash;
  if (actual.length !== expected.length) return false;
  let diff = 0; for (let i = 0; i < actual.length; i++) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
function readCookie(request: Request, key: string) { return request.headers.get("cookie")?.split(";").map((item) => item.trim()).find((item) => item.startsWith(`${key}=`))?.slice(key.length + 1); }
export function sessionCookie(token: string) { return `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_MS / 1000}`; }
export function clearSessionCookie() { return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`; }

export async function getSessionUser(request: Request): Promise<SessionUser | null> {
  const token = readCookie(request, COOKIE); if (!token) return null;
  const rows = await getDb().select({ id: users.id, email: users.email, displayName: users.displayName, role: users.role })
    .from(sessions).innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, await digest(token)), gt(sessions.expiresAt, new Date()), eq(users.isActive, true))).limit(1);
  const user = rows[0]; return user ? { ...user, role: user.role === "admin" ? "admin" : "member" } : null;
}
export async function createSession(userId: string) { const token = hex(bytes(32)); const now = new Date(); await getDb().insert(sessions).values({ id: crypto.randomUUID(), userId, tokenHash: await digest(token), createdAt: now, expiresAt: new Date(now.getTime() + SESSION_MS) }); return token; }
export async function destroySession(request: Request) { const token = readCookie(request, COOKIE); if (token) await getDb().delete(sessions).where(eq(sessions.tokenHash, await digest(token))); }
export function unauthorized() { return Response.json({ error: "请使用团队分配的 Studio Image IQ 账号登录。" }, { status: 401 }); }
export function forbidden() { return Response.json({ error: "仅管理员可以执行此操作。" }, { status: 403 }); }
