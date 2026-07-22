import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";
test("contains the free local image board", async () => { const [layout, workspace] = await Promise.all([readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"), readFile(new URL("../app/studio-workspace.tsx", import.meta.url), "utf8")]); assert.match(layout, /Studio Image Board/); assert.match(workspace, /本机预览/); assert.match(workspace, /手动排序/); assert.doesNotMatch(`${layout}\n${workspace}`, /OpenAI|AI 评估|评分中|视觉模型/); });
test("removes the disposable starter preview", async () => { await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url))); });
