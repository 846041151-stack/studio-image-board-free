"use client";

import { ChangeEvent, useMemo, useState } from "react";

type ImageItem = { name: string; url: string; score: number; role: string; reason: string; badge: string };

const initialImages: ImageItem[] = [
  { name: "01 · 正面全身", url: "https://images.unsplash.com/photo-1529139574466-a303027c1d8b?auto=format&fit=crop&w=640&q=85", score: 94, role: "推荐主图", badge: "主图资格", reason: "主体清晰、留白充足；缩略图中版型和颜色识别最稳定。" },
  { name: "02 · 侧身版型", url: "https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=640&q=85", score: 91, role: "副图 1", badge: "版型证明", reason: "紧接主图回答穿着轮廓，降低对版型的判断成本。" },
  { name: "03 · 面料细节", url: "https://images.unsplash.com/photo-1496217590455-aa63a8350eea?auto=format&fit=crop&w=640&q=85", score: 88, role: "副图 2", badge: "质感建立", reason: "在买家产生兴趣后呈现质地与工艺，支撑价格合理性。" },
  { name: "04 · 日常场景", url: "https://images.unsplash.com/photo-1485968579580-b6d095142e6e?auto=format&fit=crop&w=640&q=85", score: 84, role: "副图 3", badge: "场景代入", reason: "强化使用场景，但不应抢在版型和材质之前。" },
];

export default function Home() {
  const [images, setImages] = useState(initialImages);
  const [selected, setSelected] = useState(0);
  const [status, setStatus] = useState("待评估");
  const total = useMemo(() => Math.round(images.reduce((sum, item) => sum + item.score, 0) / images.length), [images]);

  function analyse() {
    setStatus("正在建立排序依据…");
    window.setTimeout(() => setStatus("评估完成 · 依据已生成"), 700);
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, 8);
    if (!files.length) return;
    const additions = files.map((file, index) => ({
      name: `${String(images.length + index + 1).padStart(2, "0")} · ${file.name.replace(/\.[^.]+$/, "")}`,
      url: URL.createObjectURL(file), score: 78 - index * 2, role: `待推荐`, badge: "待视觉评估",
      reason: "已加入项目。运行评分后会根据合规、缩略图识别与购物决策贡献给出排序依据。",
    }));
    setImages((current) => [...current, ...additions]);
    setStatus("新图片已加入 · 等待评估");
  }

  const current = images[selected] ?? images[0];
  return <main className="app-shell">
    <aside className="sidebar">
      <div className="brand"><span className="brand-mark">S</span><span>STUDIO / IMAGE IQ</span></div>
      <nav><a className="active">评估工作台</a><a>项目榜单</a><a>评分规则</a><a>团队归档</a></nav>
      <div className="sidebar-note"><span>评分框架 v1.0</span><p>女装 · Amazon US</p><small>评分会显示依据，结论可供团队复核。</small></div>
    </aside>
    <section className="workspace">
      <header className="topbar"><div><p className="eyebrow">SS26 / DRESS / A-024</p><h1>图片评分与顺序建议</h1></div><button className="outline">导出评估</button></header>
      <div className="project-bar"><div><span className="dot"/>颜色：Sage Green <span className="slash">/</span> 4 张图片</div><div className="status">{status}</div><button onClick={analyse}>运行 AI 评估 <span>→</span></button></div>
      <section className="hero-grid">
        <article className="score-card"><div className="score-top"><span>方案综合得分</span><span className="verified">可复核</span></div><div className="score-value">{total}<small>/100</small></div><p>评分不是审美偏好，而是按“合规 → 被看见 → 被理解 → 被信任”的买家决策顺序加权。</p><div className="meter"><i style={{ width: `${total}%` }}/></div></article>
        <article className="logic-card"><p className="eyebrow">推荐排序逻辑</p><h2>先让买家看清，再让她相信。</h2><ol><li><b>主图</b><span>搜索页识别与合规资格</span></li><li><b>副图 1–2</b><span>版型、比例与质感证明</span></li><li><b>副图 3+</b><span>场景代入、卖点与顾虑消除</span></li></ol></article>
      </section>
      <section className="content-grid">
        <article className="panel sequence"><div className="panel-head"><div><p className="eyebrow">AI 推荐顺序</p><h2>以购物决策组织，不按拍摄时间排列</h2></div><span className="pill">{images.length} 张</span></div><div className="image-row">{images.map((image, index) => <button className={`image-tile ${selected === index ? "selected" : ""}`} key={image.name} onClick={() => setSelected(index)}><img src={image.url} alt={image.name}/><span className="rank">{index + 1}</span><strong>{image.role}</strong><em>{image.score}</em></button>)}<label className="upload"><input type="file" accept="image/*" multiple onChange={upload}/><span>＋</span><small>上传图片</small></label></div></article>
        <article className="panel detail"><div className="detail-image"><img src={current.url} alt={current.name}/><span>{current.badge}</span></div><div className="detail-copy"><p className="eyebrow">{current.role} · {current.name}</p><div className="image-score">{current.score}</div><h3>本图为什么放在这里？</h3><p>{current.reason}</p><button className="text-button">查看完整评分依据 →</button></div></article>
      </section>
      <section className="rubric"><div><p className="eyebrow">评分依据</p><h2>每项分数都能追溯到可观察的画面信号</h2></div><div className="rubric-list"><Metric label="主图合规与资格" score="96" note="白底、主体占比、无干扰元素"/><Metric label="缩略图识别度" score="92" note="小尺寸下仍能看清品类、颜色、廓形"/><Metric label="商品信息贡献" score="89" note="每张图是否新增买家所需信息"/><Metric label="视觉与品牌一致性" score="86" note="光线、色彩与模特表达是否连续"/></div></section>
    </section>
  </main>;
}

function Metric({ label, score, note }: { label: string; score: string; note: string }) { return <div className="metric"><div><b>{label}</b><span>{note}</span></div><strong>{score}</strong></div>; }
