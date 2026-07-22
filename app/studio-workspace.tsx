"use client";

import { ChangeEvent, useEffect, useMemo, useState } from "react";

type ProjectSummary = { id: string; name: string; styleNumber: string; color: string; latestScore: number | null };
type UploadedImage = { id: string; filename: string; url: string; originalPosition: number };
type ImageResult = {
  imageId: string; recommendedRank: number; recommendedRole: string; mainImageEligible: boolean; totalScore: number;
  dimensionScores: { compliance: number; thumbnailRecognition: number; productClarity: number; informationGain: number; visualQuality: number; sequenceFit: number };
  visibleEvidence: string[]; ruleFindings: { rule: string; status: string; evidence: string; sourceType: string }[];
  rankingReason: string; actionAdvice: string[];
};
type Result = { overallScore: number; verdict: string; executiveSummary: string; buyerJourneyLogic: string; sequenceRisk: string; images: ImageResult[]; humanReviewRequired: string[] };
type RuleSource = { title: string; url: string; kind: string };
type ApiError = { error?: string };
type ProjectResponse = ApiError & { project: ProjectSummary };
type UploadResponse = ApiError & { images: UploadedImage[] };
type AnalysisResponse = ApiError & { run: { result: Result }; ruleSources: RuleSource[] };

export default function StudioWorkspace() {
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [name, setName] = useState("SS26 女装图片评估");
  const [styleNumber, setStyleNumber] = useState("");
  const [color, setColor] = useState("");
  const [files, setFiles] = useState<File[]>([]);
  const [previews, setPreviews] = useState<string[]>([]);
  const [uploaded, setUploaded] = useState<UploadedImage[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [sources, setSources] = useState<RuleSource[]>([]);
  const [status, setStatus] = useState("等待上传");
  const [error, setError] = useState("");
  const [activeImageId, setActiveImageId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/projects").then((response) => response.ok ? response.json() : null)
      .then((data) => data && setProjects((data as { projects: ProjectSummary[] }).projects)).catch(() => undefined);
  }, []);

  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

  const ordered = result?.images.slice().sort((a, b) => a.recommendedRank - b.recommendedRank) ?? [];
  const active = ordered.find((image) => image.imageId === activeImageId) ?? ordered[0];
  const imageUrl = (id: string) => uploaded.find((item) => item.id === id)?.url ?? previews[ordered.findIndex((item) => item.imageId === id)] ?? "";
  const canRun = files.length >= 2 && Boolean(styleNumber.trim()) && Boolean(color.trim()) && status !== "评分中";
  const readiness = useMemo(() => files.length ? `${files.length}/9 张已选择` : "建议上传 6–9 张", [files.length]);

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    const next = Array.from(event.target.files ?? []).slice(0, 9);
    previews.forEach((url) => URL.revokeObjectURL(url));
    setFiles(next); setPreviews(next.map((file) => URL.createObjectURL(file)));
    setUploaded([]); setResult(null); setError(""); setStatus(next.length ? "准备就绪" : "等待上传");
  }

  async function runEvaluation() {
    if (!canRun) return;
    setError(""); setResult(null); setStatus("创建团队项目");
    try {
      const projectResponse = await fetch("/api/projects", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, styleNumber, color }) });
      const projectData = await projectResponse.json() as ProjectResponse;
      if (!projectResponse.ok) throw new Error(projectData.error || "项目创建失败");

      setStatus("安全上传原图");
      const form = new FormData(); files.forEach((file) => form.append("images", file));
      const uploadResponse = await fetch(`/api/projects/${projectData.project.id}/images`, { method: "POST", body: form });
      const uploadData = await uploadResponse.json() as UploadResponse;
      if (!uploadResponse.ok) throw new Error(uploadData.error || "图片上传失败");
      setUploaded(uploadData.images);

      setStatus("评分中");
      const analysisResponse = await fetch(`/api/projects/${projectData.project.id}/analyze`, { method: "POST" });
      const analysisData = await analysisResponse.json() as AnalysisResponse;
      if (!analysisResponse.ok) throw new Error(analysisData.error || "视觉评分失败");
      setResult(analysisData.run.result); setSources(analysisData.ruleSources);
      setActiveImageId(analysisData.run.result.images[0]?.imageId ?? null);
      setStatus("评估完成");
      setProjects((current) => [{ ...projectData.project, latestScore: analysisData.run.result.overallScore }, ...current]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "处理失败，请重试。");
      setStatus("需要处理");
    }
  }

  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">S</span><span>STUDIO / IMAGE IQ</span></div>
      <nav><a className="active">新建评估</a><a href="#projects">项目记录</a><a href="#method">评分方法</a><a href="#sources">规则来源</a></nav>
      <div className="sidebar-note"><span>规则库版本</span><p>Amazon US · Womenswear</p><small>官方规则与团队转化方法分层记录，历史评分保留版本。</small></div>
    </aside>

    <section className="workspace">
      <header className="topbar"><div><p className="eyebrow">INTERNAL DECISION SYSTEM</p><h1>女装图片评分与顺序建议</h1></div><span className="system-badge"><i/> 团队私有存储</span></header>

      <section className="setup-card">
        <div className="setup-copy"><p className="eyebrow">01 / 建立评估项目</p><h2>上传同一款、同一颜色的一组图片</h2><p>模型会同时查看整组图片，先判断主图资格，再按买家购物决策组织副图。</p></div>
        <div className="fields">
          <label>项目名称<input value={name} onChange={(event) => setName(event.target.value)} /></label>
          <label>款号<input value={styleNumber} onChange={(event) => setStyleNumber(event.target.value)} placeholder="例如 S326" /></label>
          <label>颜色<input value={color} onChange={(event) => setColor(event.target.value)} placeholder="例如 Black" /></label>
        </div>
        <div className="upload-zone">
          <label className="upload-action"><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseFiles}/><span>＋</span><b>选择图片</b><small>JPEG / PNG / WEBP · 单张 ≤ 8MB</small></label>
          <div className="upload-status"><strong>{readiness}</strong><span>系统不会用其他颜色图片补位</span></div>
          <button className="primary" disabled={!canRun} onClick={runEvaluation}>{status === "评分中" ? "正在评分…" : "上传并运行 AI 评估"}<span>→</span></button>
        </div>
        {error && <div className="error-banner"><b>未完成：</b>{error}{error.includes("OPENAI_API_KEY") && <span> 请在站点的安全环境变量中添加 OpenAI Platform API Key。</span>}</div>}
        {!!previews.length && <div className="preview-strip">{previews.map((url, index) => <div key={url}><img src={url} alt={`待评估图片 ${index + 1}`} /><span>{String(index + 1).padStart(2, "0")}</span></div>)}</div>}
      </section>

      {result ? <>
        <section className="result-hero">
          <article className="score-card"><div className="score-top"><span>方案综合得分</span><span className={`verdict ${result.verdict}`}>{verdictText(result.verdict)}</span></div><div className="score-value">{result.overallScore}<small>/100</small></div><p>{result.executiveSummary}</p><div className="meter"><i style={{ width: `${result.overallScore}%` }} /></div></article>
          <article className="logic-card"><p className="eyebrow">买家购物逻辑</p><h2>{result.buyerJourneyLogic}</h2><div className="logic-note"><b>当前顺序风险</b><span>{result.sequenceRisk}</span></div></article>
        </section>

        <section className="panel sequence">
          <div className="panel-head"><div><p className="eyebrow">AI 推荐顺序</p><h2>每一张图必须为下一步购买判断提供新信息</h2></div><span className="pill">依据可追溯</span></div>
          <div className="image-row">{ordered.map((image) => <button className={`image-tile ${active?.imageId === image.imageId ? "selected" : ""}`} key={image.imageId} onClick={() => setActiveImageId(image.imageId)}><img src={imageUrl(image.imageId)} alt={image.recommendedRole}/><span className="rank">{image.recommendedRank}</span><strong>{image.recommendedRole}</strong><em>{image.totalScore}</em>{image.mainImageEligible && <small>主图合格</small>}</button>)}</div>
        </section>

        {active && <section className="analysis-grid">
          <article className="panel image-detail"><div className="detail-image"><img src={imageUrl(active.imageId)} alt={active.recommendedRole}/><span>第 {active.recommendedRank} 位</span></div><div className="detail-copy"><p className="eyebrow">{active.recommendedRole}</p><div className="image-score">{active.totalScore}</div><h3>为什么放在这里？</h3><p>{active.rankingReason}</p><h3>可执行修改</h3><ul>{active.actionAdvice.map((advice) => <li key={advice}>{advice}</li>)}</ul></div></article>
          <article className="panel evidence"><p className="eyebrow">可观察证据</p><h2>分数由画面信号支撑</h2><ul className="evidence-list">{active.visibleEvidence.map((item) => <li key={item}>{item}</li>)}</ul><div className="dimension-list"><Metric label="合规与主图资格" value={active.dimensionScores.compliance} max={30}/><Metric label="缩略图识别" value={active.dimensionScores.thumbnailRecognition} max={20}/><Metric label="商品与版型清晰" value={active.dimensionScores.productClarity} max={15}/><Metric label="新增信息贡献" value={active.dimensionScores.informationGain} max={15}/><Metric label="视觉品质" value={active.dimensionScores.visualQuality} max={10}/><Metric label="顺序适配" value={active.dimensionScores.sequenceFit} max={10}/></div></article>
          <article className="panel rules"><p className="eyebrow">规则检查</p><h2>官方规则与转化建议分开显示</h2><div className="rule-list">{active.ruleFindings.map((finding, index) => <div className="rule-item" key={`${finding.rule}-${index}`}><span className={`rule-state ${finding.status}`}>{statusText(finding.status)}</span><div><b>{finding.rule}</b><p>{finding.evidence}</p><small>{finding.sourceType === "amazon_official" ? "Amazon 官方规则" : "团队购物逻辑"}</small></div></div>)}</div></article>
        </section>}
      </> : <section className="method-grid" id="method"><article><span>30</span><b>合规与主图资格</b><p>白底、主体、模特、文字水印与颜色一致性。</p></article><article><span>20</span><b>缩略图识别度</b><p>移动端搜索页能否快速读出品类、颜色与廓形。</p></article><article><span>30</span><b>购买信息贡献</b><p>版型、面料、细节是否减少买家的不确定性。</p></article><article><span>20</span><b>视觉品质与顺序</b><p>美感服务于商品理解，并形成连续决策路径。</p></article></section>}

      <section className="footer-grid">
        <article id="projects"><p className="eyebrow">团队项目记录</p><h2>最近评估</h2>{projects.length ? <div className="project-list">{projects.slice(0, 5).map((project) => <div key={project.id}><span><b>{project.styleNumber}</b> · {project.color}</span><strong>{project.latestScore ?? "—"}</strong></div>)}</div> : <p className="muted">完成第一次评估后，项目与历史分数会保存在团队数据库。</p>}</article>
        <article id="sources"><p className="eyebrow">规则来源</p><h2>结论可以回到原始依据</h2>{sources.length ? sources.map((source) => <a href={source.url} target="_blank" rel="noreferrer" key={source.url}>{source.title} ↗</a>) : <><a href="https://sellercentral.amazon.com/help/hub/reference/external/1881?locale=en-US" target="_blank" rel="noreferrer">Amazon Product image requirements ↗</a><a href="https://sellercentral.amazon.com/gp/help/external/G200498950" target="_blank" rel="noreferrer">Amazon Clothing image guidelines ↗</a></>}</article>
      </section>
    </section>
  </main>;
}

function Metric({ label, value, max }: { label: string; value: number; max: number }) { return <div className="metric"><div><b>{label}</b><i><span style={{ width: `${value / max * 100}%` }}/></i></div><strong>{value}<small>/{max}</small></strong></div>; }
function verdictText(value: string) { return value === "ready" ? "可投入使用" : value === "blocked" ? "主图受阻" : "建议修改"; }
function statusText(value: string) { return value === "pass" ? "通过" : value === "fail" ? "不通过" : value === "uncertain" ? "人工复核" : "提醒"; }
