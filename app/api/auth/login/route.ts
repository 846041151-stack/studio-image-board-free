import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, hashPassword, sessionCookie, verifyPassword } from "@/lib/auth";
import { env } from "cloudflare:workers";

type Runtime = { BOOTSTRAP_ADMIN_EMAIL?: string; BOOTSTRAP_ADMIN_PASSWORD?: string };
async function ensureBootstrapAdmin() {
  const db = getDb(); const existing = await db.select({ id: users.id }).from(users).limit(1);
  if (existing.length) return;
  const runtime = env as unknown as Runtime;
  const email = runtime.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase(); const password = runtime.BOOTSTRAP_ADMIN_PASSWORD;
  if (!email || !password || password.length < 12) return;
  const secured = await hashPassword(password); const now = new Date();
  await db.insert(users).values({ id: crypto.randomUUID(), email, displayName: "Team Admin", passwordHash: secured.hash, passwordSalt: secured.salt, role: "admin", isActive: true, createdAt: now, updatedAt: now });
}
export async function POST(request: Request) {
  const body = await request.json().catch(() => null) as { email?: string; password?: string } | null;
  const email = body?.email?.trim().toLowerCase(); const password = body?.password;
  if (!email || !password) return Response.json({ error: "请输入邮箱和密码。" }, { status: 400 });
  await ensureBootstrapAdmin();
  const user = (await getDb().select().from(users).where(eq(users.email, email)).limit(1))[0];
  if (!user || !user.isActive || !(await verifyPassword(password, user.passwordSalt, user.passwordHash))) return Response.json({ error: "邮箱、密码错误，或账号已被停用。" }, { status: 401 });
  const token = await createSession(user.id);
  return Response.json({ user: { email: user.email, displayName: user.displayName, role: user.role } }, { headers: { "set-cookie": sessionCookie(token), "cache-control": "no-store" } });
}
