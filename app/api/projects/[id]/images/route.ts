import { asc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { projectImages, projects } from "@/db/schema";
import { getSessionUser, unauthorized } from "@/lib/auth";

type RuntimeEnv = { IMAGES_BUCKET: R2Bucket };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const db = getDb();
  const owned = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, id)).limit(1);
  if (!owned.length) return Response.json({ error: "项目不存在。" }, { status: 404 });
  const images = await db.select().from(projectImages).where(eq(projectImages.projectId, id)).orderBy(asc(projectImages.originalPosition));
  return Response.json({ images: images.map((image) => ({ ...image, url: `/api/images/${image.id}` })) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const db = getDb();
  const owned = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, id)).limit(1);
  if (!owned.length) return Response.json({ error: "项目不存在。" }, { status: 404 });

  const form = await request.formData();
  const files = form.getAll("images").filter((item): item is File => item instanceof File);
  if (!files.length || files.length > 9) return Response.json({ error: "一次请选择 1–9 张图片。" }, { status: 400 });
  if (files.some((file) => !file.type.startsWith("image/") || file.size > 8 * 1024 * 1024)) {
    return Response.json({ error: "仅支持单张不超过 8MB 的图片。" }, { status: 400 });
  }

  const existing = await db.select({ position: projectImages.originalPosition }).from(projectImages).where(eq(projectImages.projectId, id)).orderBy(asc(projectImages.originalPosition));
  const start = existing.length ? Math.max(...existing.map((row) => row.position)) + 1 : 1;
  const bucket = (env as unknown as RuntimeEnv).IMAGES_BUCKET;
  const rows = [];
  for (const [offset, file] of files.entries()) {
    const imageId = crypto.randomUUID();
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "-").slice(-120);
    const objectKey = `${user.id}/${id}/${imageId}-${safeName}`;
    await bucket.put(objectKey, file.stream(), { httpMetadata: { contentType: file.type } });
    rows.push({
      id: imageId, projectId: id, objectKey, filename: file.name,
      contentType: file.type, byteSize: file.size, originalPosition: start + offset,
      uploadedBy: user.email, createdAt: new Date(),
    });
  }
  await db.insert(projectImages).values(rows);
  await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, id));
  return Response.json({ images: rows.map((image) => ({ ...image, url: `/api/images/${image.id}` })) }, { status: 201 });
}
