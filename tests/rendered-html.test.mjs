import assert from "node:assert/strict";
import { access, readFile } from "node:fs/promises";
import test from "node:test";

const root = new URL("../", import.meta.url);

test("contains the finished Image IQ workspace", async () => {
  const [layout, workspace] = await Promise.all([
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/studio-workspace.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(layout, /Studio Image IQ/);
  assert.match(workspace, /女装图片评分与顺序建议/);
  assert.match(workspace, /上传并运行 AI 评估/);
  assert.doesNotMatch(`${layout}\n${workspace}`, /codex-preview|Your site is taking shape|react-loading-skeleton/i);
});

test("removes the disposable starter preview", async () => {
  await assert.rejects(access(new URL("../app/_sites-preview/SkeletonPreview.tsx", import.meta.url)));
  await assert.rejects(access(new URL("../app/_sites-preview/preview.css", import.meta.url)));
});
