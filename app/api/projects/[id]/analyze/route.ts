import { asc, desc, eq } from "drizzle-orm";
import { env } from "cloudflare:workers";
import OpenAI from "openai";
import { zodTextFormat } from "openai/helpers/zod";
import { getDb } from "@/db";
import { analysisRuns, projectImages, projects } from "@/db/schema";
import { AnalysisResultSchema, type AnalysisResult } from "@/lib/analysis-schema";
import { AMAZON_RULE_SOURCES, ANALYSIS_PROMPT, RULE_VERSION } from "@/lib/amazon-rules";
import { getSessionUser, unauthorized } from "@/lib/auth";

type RuntimeEnv = {
  IMAGES_BUCKET: R2Bucket;
  OPENAI_API_KEY?: string;
  OPENAI_VISION_MODEL?: string;
};

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const db = getDb();
  const owned = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, id)).limit(1);
  if (!owned.length) return Response.json({ error: "项目不存在。" }, { status: 404 });
  const runs = await db.select().from(analysisRuns).where(eq(analysisRuns.projectId, id)).orderBy(desc(analysisRuns.createdAt)).limit(10);
  return Response.json({ runs: runs.map((run) => ({ ...run, result: JSON.parse(run.resultJson) })) });
}

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser(request);
  if (!user) return unauthorized();
  const { id } = await context.params;
  const runtime = env as unknown as RuntimeEnv;
  if (!runtime.OPENAI_API_KEY) {
    return Response.json({ error: "视觉模型尚未配置：缺少 OPENAI_API_KEY。" }, { status: 503 });
  }

  const db = getDb();
  const projectRows = await db.select().from(projects).where(eq(projects.id, id)).limit(1);
  if (!projectRows.length) return Response.json({ error: "项目不存在。" }, { status: 404 });
  const project = projectRows[0];
  const images = await db.select().from(projectImages).where(eq(projectImages.projectId, id)).orderBy(asc(projectImages.originalPosition));
  if (images.length < 2) return Response.json({ error: "至少上传 2 张图片后再进行排序评估。" }, { status: 400 });

  const imageContent: Array<{ type: "input_image"; image_url: string; detail: "high" }> = [];
  for (const image of images) {
    const object = await runtime.IMAGES_BUCKET.get(image.objectKey);
    if (!object) return Response.json({ error: `图片 ${image.filename} 已丢失，请重新上传。` }, { status: 409 });
    const base64 = arrayBufferToBase64(await object.arrayBuffer());
    imageContent.push({ type: "input_image", image_url: `data:${image.contentType};base64,${base64}`, detail: "high" });
  }

  const model = runtime.OPENAI_VISION_MODEL || "gpt-5.6";
  const openai = new OpenAI({ apiKey: runtime.OPENAI_API_KEY });
  const imageManifest = images.map((image, index) => `${index + 1}. imageId=${image.id}; filename=${image.filename}; uploadedPosition=${image.originalPosition}`).join("\n");

  try {
    const response = await openai.responses.parse({
      model,
      store: false,
      reasoning: { effort: "medium" },
      input: [{
        role: "user",
        content: [
          {
            type: "input_text",
            text: `${ANALYSIS_PROMPT}\n\nPROJECT:\nStyle: ${project.styleNumber}\nColor: ${project.color}\nProject: ${project.name}\n\nIMAGE MANIFEST (images follow in this exact order):\n${imageManifest}\n\nReturn exactly one result for every imageId. Ranks must be unique from 1 to ${images.length}.`,
          },
          ...imageContent,
        ],
      }],
      text: { format: zodTextFormat(AnalysisResultSchema, "womenswear_image_review") },
    });

    if (!response.output_parsed) throw new Error("模型未返回结构化评分。");
    const normalized = normalizeResult(response.output_parsed, images.map((image) => image.id));
    const run = {
      id: crypto.randomUUID(), projectId: id, model, ruleVersion: RULE_VERSION,
      overallScore: normalized.overallScore, resultJson: JSON.stringify(normalized),
      createdBy: user.email, createdAt: new Date(),
    };
    await db.insert(analysisRuns).values(run);
    await db.update(projects).set({ status: normalized.verdict, updatedAt: new Date() }).where(eq(projects.id, id));
    return Response.json({
      run: { ...run, result: normalized },
      ruleSources: AMAZON_RULE_SOURCES,
      privacy: { apiStore: false, imageStorage: "team-private-r2" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "视觉分析失败";
    return Response.json({ error: message }, { status: 502 });
  }
}

function normalizeResult(result: AnalysisResult, expectedIds: string[]): AnalysisResult {
  const expected = new Set(expectedIds);
  const returned = new Set(result.images.map((image) => image.imageId));
  if (returned.size !== expected.size || [...expected].some((id) => !returned.has(id))) {
    throw new Error("模型返回的图片清单不完整，请重试。");
  }

  const scored = result.images.map((image) => ({
    ...image,
    totalScore: Object.values(image.dimensionScores).reduce((sum, value) => sum + value, 0),
  }));
  scored.sort((a, b) => a.recommendedRank - b.recommendedRank);
  if (!scored[0]?.mainImageEligible) {
    const eligible = scored.filter((image) => image.mainImageEligible).sort((a, b) => b.totalScore - a.totalScore)[0];
    if (eligible) scored.splice(scored.indexOf(eligible), 1), scored.unshift(eligible);
  }
  const images = scored.map((image, index) => ({ ...image, recommendedRank: index + 1 }));
  const overallScore = Math.round(images.reduce((sum, image) => sum + image.totalScore, 0) / images.length);
  return { ...result, overallScore, verdict: images.some((image) => image.mainImageEligible) ? result.verdict : "blocked", images };
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, Math.min(i + chunkSize, bytes.length)));
  }
  return btoa(binary);
}
