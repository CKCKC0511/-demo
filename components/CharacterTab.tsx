"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ImageUploader from "./ImageUploader";
import GenTimer from "./GenTimer";
import { buildPortraitPrompt } from "@/lib/prompt";

interface Props {
  appliedPortrait: string | null;
  onApply: (url: string) => void;
}

interface GenJob {
  id: number;
  status: "loading" | "done" | "error";
  url?: string;
  error?: string;
  startedAt: number;
  elapsedMs?: number;
}

const STYLE_CHIPS = [
  "日系赛璐璐动漫",
  "厚涂半写实",
  "国风古风",
  "赛博朋克霓虹",
  "treasure 治愈插画",
  "3D 卡通渲染",
];

const SIZES = [
  { label: "2K · 9:16", value: "1440x2560" },
  { label: "4K · 9:16", value: "2160x3840" },
];

export default function CharacterTab({ appliedPortrait, onApply }: Props) {
  const [styleText, setStyleText] = useState("");
  const [styleDescription, setStyleDescription] = useState("");
  const [description, setDescription] = useState("");
  const [styleImage, setStyleImage] = useState<string | null>(null);
  const [styleImageName, setStyleImageName] = useState<string | null>(null);
  const [refImage, setRefImage] = useState<string | null>(null);
  const [refImageName, setRefImageName] = useState<string | null>(null);
  const [size, setSize] = useState("1440x2560");

  // 多次生成：每次点击新建一个任务，可并发执行
  const [jobs, setJobs] = useState<GenJob[]>([]);
  const jobIdRef = useRef(0);
  const [copied, setCopied] = useState(false);

  const runningCount = jobs.filter((j) => j.status === "loading").length;

  // 提示词外显：根据输入实时拼装，用户可手动编辑覆盖
  const [promptDraft, setPromptDraft] = useState("");
  const [promptEdited, setPromptEdited] = useState(false);

  const autoPrompt = useMemo(
    () =>
      buildPortraitPrompt({
        styleText,
        styleDescription,
        description,
        hasStyleImage: Boolean(styleImage),
        hasRefImage: Boolean(refImage),
      }),
    [styleText, styleDescription, description, styleImage, refImage]
  );

  // 未手动编辑时，提示词跟随输入实时更新
  useEffect(() => {
    if (!promptEdited) setPromptDraft(autoPrompt);
  }, [autoPrompt, promptEdited]);

  function updateJob(id: number, patch: Partial<GenJob>) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function handleGenerate() {
    if (!promptDraft.trim()) return;
    const id = ++jobIdRef.current;
    const start = Date.now();
    // 新任务插到最前面，可并发执行，保留历史结果
    setJobs((prev) => [{ id, status: "loading", startedAt: start }, ...prev]);

    // 快照当前输入，避免请求进行中用户改动影响这次生成
    const payload = {
      styleText,
      styleDescription,
      description,
      styleImage,
      refImage,
      size,
      prompt: promptDraft,
    };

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
        <h2>输入设定</h2>
        <p className="hint">
          以下输入全部可选，至少填写一项。系统会自动融合成一条结构化提示词。
        </p>

        <div className="field">
          <label>
            文字描述
            <span className="opt">可选</span>
          </label>
          <textarea
            rows={4}
            placeholder="描述角色与陪伴场景，例如：一位银发少女，穿米白色针织衫，温柔微笑，坐在窗边的午后阳光里……"
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              // 文字描述变化时强制让提示词重新自动同步（即使之前手动编辑过）
              setPromptEdited(false);
            }}
          />
        </div>

        <div className="field">
          <label>
            风格标签
            <span className="opt">可选</span>
          </label>
          <input
            type="text"
            placeholder="例如：日系赛璐璐 / 厚涂半写实 / 国风"
            value={styleText}
            onChange={(e) => setStyleText(e.target.value)}
          />
          <div className="chips">
            {STYLE_CHIPS.map((c) => (
              <span
                key={c}
                className="chip"
                onClick={() => setStyleText(c)}
              >
                {c}
              </span>
            ))}
          </div>
        </div>

        <div className="field">
          <label>
            风格描述
            <span className="opt">可选</span>
          </label>
          <textarea
            rows={4}
            placeholder="填写更详细的画风描述，例如：柔和低饱和色彩，细腻赛璐璐上色，线条干净，笔触轻盈，材质质感偏柔和……"
            value={styleDescription}
            onChange={(e) => setStyleDescription(e.target.value)}
          />
        </div>

        <div className="row">
          <ImageUploader
            label="风格参考图"
            optional
            value={styleImage}
            fileName={styleImageName}
            onChange={(v, n) => {
              setStyleImage(v);
              setStyleImageName(n);
            }}
          />
          <ImageUploader
            label="角色参考图"
            optional
            value={refImage}
            fileName={refImageName}
            onChange={(v, n) => {
              setRefImage(v);
              setRefImageName(n);
            }}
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

        <div className="field">
          <label>
            提示词（实时外显，可编辑）
            <span className="opt">发送给 Seedream</span>
          </label>
          <textarea
            rows={7}
            value={promptDraft}
            placeholder="填写左侧设定后，这里会自动拼装提示词"
            onChange={(e) => {
              setPromptDraft(e.target.value);
              setPromptEdited(true);
            }}
          />
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginTop: 8,
            }}
          >
            <span className="hint" style={{ margin: 0 }}>
              {promptEdited ? "已手动编辑，将按此内容生成" : "随输入自动更新"}
            </span>
            <span style={{ display: "flex", gap: 8 }}>
              {promptEdited && (
                <button
                  className="copy-btn"
                  onClick={() => {
                    setPromptEdited(false);
                    setPromptDraft(autoPrompt);
                  }}
                >
                  恢复自动
                </button>
              )}
              <button
                className="copy-btn"
                onClick={() => {
                  navigator.clipboard.writeText(promptDraft);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? "已复制" : "复制"}
              </button>
            </span>
          </div>
        </div>

        <button
          className="btn"
          disabled={!promptDraft.trim()}
          onClick={handleGenerate}
        >
          {runningCount > 0
            ? `生成角色立绘（${runningCount} 个进行中…）`
            : "生成角色立绘"}
        </button>
        {!promptDraft.trim() && (
          <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
            提示词不能为空。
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
              <span className="emoji">🎨</span>
              填好左侧设定后点击「生成角色立绘」
            </div>
          </div>
        ) : (
          <div className="gallery">
            {jobs.map((job) => (
              <div className="gallery-item" key={job.id}>
                <div className="gallery-timer">
                  <GenTimer startedAt={job.startedAt} elapsedMs={job.elapsedMs} />
                </div>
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
                    <img src={job.url} alt="生成的角色立绘" />
                    <div className="gallery-actions">
                      <button
                        className="copy-btn"
                        onClick={() => onApply(job.url!)}
                      >
                        {appliedPortrait === job.url ? "✓ 已应用" : "应用"}
                      </button>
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
