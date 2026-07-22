import { desc } from "drizzle-orm";
import { getDb } from "@/db";
import { analysisRuns, projects } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/auth";

export async function GET(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const db = getDb();
  const rows = await db.select().from(projects).orderBy(desc(projects.updatedAt));
  const runs = await db.select().from(analysisRuns).orderBy(desc(analysisRuns.createdAt));
  const latestByProject = new Map<string, typeof runs[number]>();
  for (const run of runs) if (!latestByProject.has(run.projectId)) latestByProject.set(run.projectId, run);

  return Response.json({
    projects: rows.map((project) => ({
      ...project,
      latestScore: latestByProject.get(project.id)?.overallScore ?? null,
      latestAnalysisAt: latestByProject.get(project.id)?.createdAt ?? null,
    })),
  });
}

export async function POST(request: Request) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();

  const body = await request.json() as { name?: string; styleNumber?: string; color?: string };
  const name = body.name?.trim();
  const styleNumber = body.styleNumber?.trim();
  const color = body.color?.trim();
  if (!name || !styleNumber || !color) {
    return Response.json({ error: "项目名称、款号和颜色均为必填项。" }, { status: 400 });
  }

  const now = new Date();
  const project = {
    id: crypto.randomUUID(), name, styleNumber, color,
    category: "women_apparel", status: "draft", ownerEmail: user.email,
    createdAt: now, updatedAt: now,
  };
  await getDb().insert(projects).values(project);
  return Response.json({ project }, { status: 201 });
}
