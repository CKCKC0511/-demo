"use client";

import { useRef, useState } from "react";
import ImageUploader from "./ImageUploader";
import GenTimer from "./GenTimer";

interface GenJob {
  id: number;
  status: "loading" | "done" | "error";
  url?: string;
  error?: string;
  startedAt: number;
  elapsedMs?: number;
}

interface RefImg {
  data: string | null;
  name: string | null;
}

const SIZES = [
  { label: "2K · 9:16", value: "1440x2560" },
  { label: "4K · 9:16", value: "2160x3840" },
];
const SLOTS = [0, 1, 2];

export default function TextImageToImageTab() {
  const [prompt, setPrompt] = useState("");
  const [size, setSize] = useState("1440x2560");
  const [refs, setRefs] = useState<RefImg[]>([
    { data: null, name: null },
    { data: null, name: null },
    { data: null, name: null },
  ]);

  const [jobs, setJobs] = useState<GenJob[]>([]);
  const jobIdRef = useRef(0);

  const runningCount = jobs.filter((j) => j.status === "loading").length;
  const images = refs.map((r) => r.data).filter((d): d is string => Boolean(d));

  function setRef(i: number, data: string | null, name: string | null) {
    setRefs((prev) => prev.map((r, idx) => (idx === i ? { data, name } : r)));
  }

  function updateJob(id: number, patch: Partial<GenJob>) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function handleGenerate() {
    if (!prompt.trim()) return;
    if (images.length === 0) return;
    const id = ++jobIdRef.current;
    const start = Date.now();
    setJobs((prev) => [{ id, status: "loading", startedAt: start }, ...prev]);

    const payload = { prompt, images, size };

    try {
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "生成失败");
      const url = (data.images || []).find((u: string) => u);
      if (!url) throw new Error("未返回图片");
      updateJob(id, { status: "done", url, elapsedMs: Date.now() - start });
    } catch (e) {
      updateJob(id, {
        status: "error",
        error: e instanceof Error ? e.message : "生成失败",
        elapsedMs: Date.now() - start,
      });
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>文 + 图生图</h2>
        <p className="hint">
          自己编辑提示词，并上传 1~3 张参考图，一起原样发送给 Seedream（图生图 / 多图融合 / 图像编辑）。
        </p>

        <div className="row">
          {SLOTS.map((i) => (
            <ImageUploader
              key={i}
              label={`参考图${i + 1}（输入图${i + 1}）`}
              optional
              value={refs[i].data}
              fileName={refs[i].name}
              onChange={(v, n) => setRef(i, v, n)}
            />
          ))}
        </div>

        <div className="field">
          <label>
            提示词
            <span className="opt">直接发送给 Seedream</span>
          </label>
          <textarea
            rows={10}
            placeholder="描述你想要的画面 / 编辑指令，例如：保持参考图人物，换成夜晚霓虹背景……"
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
          />
        </div>

        <div className="field">
          <label>输出尺寸</label>
          <div className="size-select">
            {SIZES.map((s) => (
              <button
                key={s.value}
                className={size === s.value ? "active" : ""}
                onClick={() => setSize(s.value)}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <button
          className="btn"
          disabled={!prompt.trim() || images.length === 0}
          onClick={handleGenerate}
        >
          {runningCount > 0
            ? `生成图片（${runningCount} 个进行中…）`
            : "生成图片"}
        </button>
        {!prompt.trim() && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            提示词不能为空。
          </p>
        )}
        {prompt.trim() && images.length === 0 && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            请至少上传一张参考图。
          </p>
        )}
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
          可多次点击连续生成，生成过程中也能继续点；点「清空」可清除历史结果。
        </p>
      </div>

      <div className="card result">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0 }}>生成结果</h2>
          {jobs.length > 0 && (
            <button className="copy-btn" onClick={() => setJobs([])}>
              清空
            </button>
          )}
        </div>
        <p className="hint">
          Seedream 4.5 · 共 {jobs.length} 张
          {runningCount > 0 ? ` · ${runningCount} 个生成中` : ""}
        </p>
        {jobs.length === 0 ? (
          <div className="result-body">
            <div className="empty-state">
              <span className="emoji">🖼️</span>
              上传参考图、填写提示词后点击「生成图片」
            </div>
          </div>
        ) : (
          <div className="gallery">
            {jobs.map((job) => (
              <div className="gallery-item" key={job.id}>
                {job.status === "loading" && (
                  <div className="gallery-state">
                    <div className="spinner" />
                    <div>绘制中…</div>
                  </div>
                )}
                {job.status === "error" && (
                  <div className="gallery-state error">⚠️ {job.error}</div>
                )}
                {job.status === "done" && job.url && (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={job.url} alt="生成的图片" />
                    <div className="gallery-actions">
                      <a
                        className="copy-btn"
                        href={job.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        打开
                      </a>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
