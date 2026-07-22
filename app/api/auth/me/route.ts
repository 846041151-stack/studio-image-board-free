import { getSessionUser, unauthorized } from "@/lib/auth";
export async function GET(request: Request) { const user = await getSessionUser(request); return user ? Response.json({ user }, { headers: { "cache-control": "no-store" } }) : unauthorized(); }
