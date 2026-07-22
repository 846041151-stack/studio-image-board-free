"use client";

import { ChangeEvent, useMemo, useState } from "react";

type ImageItem = { id: string; name: string; url: string };
const checklist = [
  "主图：纯白背景、单一商品、无文字/拼贴/边框",
  "主图：商品在画面中清晰且占比充足",
  "颜色：展示图片与实际销售颜色一致",
  "副图：依次补充全身版型、背面、细节、面料与尺码信息",
  "每一张图都提供新信息，避免相近姿势重复",
];

export default function StudioWorkspace() {
  const [images, setImages] = useState<ImageItem[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const [checked, setChecked] = useState<Record<number, boolean>>({});

  const current = images.find((image) => image.id === active) ?? images[0];
  const completion = useMemo(() => Math.round(Object.values(checked).filter(Boolean).length / checklist.length * 100), [checked]);

  function chooseFiles(event: ChangeEvent<HTMLInputElement>) {
    images.forEach((image) => URL.revokeObjectURL(image.url));
    const next = Array.from(event.target.files ?? []).slice(0, 9).map((file) => ({ id: crypto.randomUUID(), name: file.name, url: URL.createObjectURL(file) }));
    setImages(next); setActive(next[0]?.id ?? null); setChecked({});
  }
  function move(id: string, direction: -1 | 1) {
    setImages((items) => { const index = items.findIndex((item) => item.id === id); const target = index + direction; if (target < 0 || target >= items.length) return items; const next = [...items]; [next[index], next[target]] = [next[target], next[index]]; return next; });
  }
  function remove(id: string) { setImages((items) => { const image = items.find((item) => item.id === id); if (image) URL.revokeObjectURL(image.url); const next = items.filter((item) => item.id !== id); setActive(next[0]?.id ?? null); return next; }); }

  return <main className="tool-shell">
    <header className="tool-header"><div className="brand"><span className="brand-mark">S</span><span>STUDIO / IMAGE BOARD</span></div><span className="local-badge">本机预览 · 不上传 · 无 API 费用</span></header>
    <section className="intro"><p className="eyebrow">AMAZON US WOMENSWEAR</p><h1>主副图预览与排序板</h1><p>在浏览器中导入同一款、同一颜色的图片，拖出你认为最适合买家浏览的顺序。图片不会上传或保存到服务器。</p></section>
    <section className="upload-card"><label className="upload-button"><input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={chooseFiles}/><span>＋</span><b>导入图片</b><small>JPEG / PNG / WEBP · 最多 9 张</small></label><p>{images.length ? `已导入 ${images.length} 张 · 点击下方图片查看与调整顺序` : "建议导入 6–9 张：主图、全身、背面、细节、面料、尺码"}</p></section>
    {images.length > 0 ? <>
      <section className="preview-grid">
        <article className="amazon-card"><div className="card-head"><span>亚马逊商品页预览</span><b>第 1 张为主图</b></div><div className="listing-preview"><div className="thumbs">{images.map((image, index) => <button onClick={() => setActive(image.id)} className={current?.id === image.id ? "selected" : ""} key={image.id}><img src={image.url} alt={`图片 ${index + 1}`} /><span>{index + 1}</span></button>)}</div><div className="main-image">{current && <img src={current.url} alt={current.name}/>}</div><div className="product-copy"><p>YOUR BRAND</p><h2>Women&apos;s Apparel</h2><div className="stars">★★★★★</div><strong>$00.00</strong><small>图片顺序会影响买家先看到什么信息。</small></div></div></article>
        <aside className="check-card"><p className="eyebrow">固定检查清单</p><h2>先检查，再定主图</h2><div className="progress"><i style={{ width: `${completion}%` }}/></div><b>{completion}% 已检查</b>{checklist.map((item, index) => <label key={item}><input type="checkbox" checked={!!checked[index]} onChange={(event) => setChecked((value) => ({ ...value, [index]: event.target.checked }))}/><span>{item}</span></label>)}<small>此清单仅供团队自查，请以 Seller Central 当前要求为准。</small></aside>
      </section>
      <section className="sequence-card"><div><p className="eyebrow">手动排序</p><h2>按买家浏览路径排列</h2><p>推荐思路：主图 → 全身版型 → 背面/侧面 → 细节 → 面料 → 尺码与场景。</p></div><div className="sequence">{images.map((image, index) => <article className={current?.id === image.id ? "active" : ""} key={image.id}><button className="image-select" onClick={() => setActive(image.id)}><img src={image.url} alt={image.name}/><span>{String(index + 1).padStart(2, "0")}</span></button><p title={image.name}>{image.name}</p><div><button onClick={() => move(image.id, -1)} disabled={index === 0} aria-label="前移">←</button><button onClick={() => move(image.id, 1)} disabled={index === images.length - 1} aria-label="后移">→</button><button onClick={() => remove(image.id)} aria-label="移除">×</button></div></article>)}</div></section>
    </> : <section className="empty-state"><span>01 — 09</span><h2>你的图片将在这里形成亚马逊式预览</h2><p>无需登录、无需 API Key、无需上传原图。</p></section>}
    <footer>Studio Image Board · 免费本地预览工具 · 图片仅保留在当前浏览器会话</footer>
  </main>;
}
