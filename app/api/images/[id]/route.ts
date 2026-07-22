import { eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import { getDb } from "@/db";
import { projectImages, projects } from "@/db/schema";
import { getRequestUser, unauthorized } from "@/lib/request-user";

type RuntimeEnv = { IMAGES_BUCKET: R2Bucket };

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = getRequestUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const rows = await getDb().select({ image: projectImages }).from(projectImages)
    .innerJoin(projects, eq(projectImages.projectId, projects.id))
    .where(eq(projectImages.id, id)).limit(1);
  if (!rows.length) return new Response("Not found", { status: 404 });
  const object = await (env as unknown as RuntimeEnv).IMAGES_BUCKET.get(rows[0].image.objectKey);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": rows[0].image.contentType,
      "cache-control": "private, max-age=3600",
      "content-disposition": `inline; filename*=UTF-8''${encodeURIComponent(rows[0].image.filename)}`,
    },
  });
}
