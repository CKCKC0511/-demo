"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ImageUploader from "./ImageUploader";
import GenTimer from "./GenTimer";
import { shrinkImageForUpload } from "@/lib/clientImage";
import {
  buildUserPortraitPromptWithRef,
  oppositeGender,
  type CharacterInfo,
} from "@/lib/prompt";

interface Props {
  characterPortrait: string | null; // 从「角色立绘生成」应用过来的立绘（可选）
  onGoToCharacterTab: () => void;
}

interface GenJob {
  id: number;
  status: "loading" | "done" | "error";
  url?: string;
  error?: string;
  startedAt: number;
  elapsedMs?: number;
}

const SIZES = [
  { label: "2K · 9:16", value: "1440x2560" },
  { label: "4K · 9:16", value: "2160x3840" },
];

export default function UserRefTab({
  characterPortrait,
  onGoToCharacterTab,
}: Props) {
  const [gender, setGender] = useState("女");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [opening, setOpening] = useState("");
  const [size, setSize] = useState("1440x2560");

  // 角色立绘：直接作为图像参考（风格样本）喂给生图模型
  const [manualImage, setManualImage] = useState<string | null>(null);
  const [manualImageName, setManualImageName] = useState<string | null>(null);
  const portrait = manualImage ?? characterPortrait;

  const [error, setError] = useState<string | null>(null);

  // 多次生成：每次点击新建一个任务，可并发执行
  const [jobs, setJobs] = useState<GenJob[]>([]);
  const jobIdRef = useRef(0);
  const runningCount = jobs.filter((j) => j.status === "loading").length;

  const userGender = oppositeGender(gender);

  const info: CharacterInfo = useMemo(
    () => ({ gender, name, bio, opening }),
    [gender, name, bio, opening]
  );

  // 提示词外显：由角色信息拼装（参考图直出版），可手动编辑
  const [prompt, setPrompt] = useState("");
  const [promptEdited, setPromptEdited] = useState(false);
  const autoPrompt = useMemo(
    () => buildUserPortraitPromptWithRef(info),
    [info]
  );
  useEffect(() => {
    if (!promptEdited) setPrompt(autoPrompt);
  }, [autoPrompt, promptEdited]);

  function updateJob(id: number, patch: Partial<GenJob>) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function handleGenerate() {
    if (!prompt.trim()) return;
    if (!portrait) {
      setError("请上传或应用一张角色立绘作为参考图。");
      return;
    }
    setError(null);

    // 快照当前输入
    const snapPortrait = portrait;
    const snapSize = size;
    const snapPrompt = prompt;

    const id = ++jobIdRef.current;
    const start = Date.now();
    setJobs((prev) => [{ id, status: "loading", startedAt: start }, ...prev]);

    try {
      // 应用过来的立绘可能是超大 base64（data URL），发送前先压缩，避免 413 请求体过大
      const refImage = (await shrinkImageForUpload(snapPortrait)) ?? snapPortrait;
      const res = await fetch("/api/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // 角色立绘作为风格参考图（输入图1）直接喂给生图模型
          images: [refImage],
          size: snapSize,
          prompt: snapPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "用户立绘生成失败");
      const url = (data.images || []).find((u: string) => u);
      if (!url) throw new Error("未返回图片");
      updateJob(id, { status: "done", url, elapsedMs: Date.now() - start });
    } catch (e) {
      updateJob(id, {
        status: "error",
        error: e instanceof Error ? e.message : "用户立绘生成失败",
        elapsedMs: Date.now() - start,
      });
    }
  }

  return (
    <div className="layout">
      <div className="card">
        <h2>角色信息</h2>
        <p className="hint">
          参考图直出：把角色立绘直接作为画风参考图（输入图1）喂给生图模型，结合角色名称、简介、开场白生成异性用户立绘。强调两者画风完全统一、用户背景契合角色简介与开场白；性别强制为角色异性，且不照搬参考图人物的长相与性别。
        </p>

        <ImageUploader
          label="角色立绘（作为画风参考图）"
          value={portrait}
          fileName={
            manualImage
              ? manualImageName
              : characterPortrait
              ? "已应用的角色立绘"
              : null
          }
          onChange={(v, n) => {
            setManualImage(v);
            setManualImageName(n);
          }}
        />
        {!portrait && (
          <div className="field" style={{ marginTop: -8 }}>
            <button className="copy-btn" onClick={onGoToCharacterTab}>
              或去「角色立绘生成」应用一张
            </button>
          </div>
        )}

        <div className="field">
          <label>角色性别</label>
          <div className="size-select">
            {["女", "男"].map((g) => (
              <button
                key={g}
                className={gender === g ? "active" : ""}
                onClick={() => setGender(g)}
              >
                {g}
              </button>
            ))}
          </div>
          <p className="hint" style={{ marginTop: 6, marginBottom: 0 }}>
            用户将生成为角色的异性：{userGender}性
          </p>
        </div>

        <div className="field">
          <label>角色名称</label>
          <input
            type="text"
            placeholder="例如：林溪"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>

        <div className="field">
          <label>角色简介</label>
          <textarea
            rows={3}
            placeholder="角色的身份、性格、世界观背景……"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
          />
        </div>

        <div className="field">
          <label>角色开场白</label>
          <textarea
            rows={2}
            placeholder="角色与用户初次见面时说的话……"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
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
            用户立绘提示词
            <span className="opt">发送给 Seedream，可编辑</span>
          </label>
          <textarea
            rows={12}
            value={prompt}
            placeholder="随角色信息自动拼装，可手动修改"
            onChange={(e) => {
              setPrompt(e.target.value);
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
            {promptEdited && (
              <button
                className="copy-btn"
                onClick={() => {
                  setPromptEdited(false);
                  setPrompt(autoPrompt);
                }}
              >
                恢复自动
              </button>
            )}
          </div>
        </div>

        <button
          className="btn"
          disabled={!prompt.trim()}
          onClick={handleGenerate}
        >
          {runningCount > 0
            ? `生成用户立绘（${runningCount} 个进行中…）`
            : "生成用户立绘"}
        </button>
        <p className="hint" style={{ marginTop: 10, marginBottom: 0 }}>
          可多次点击连续生成，生成过程中也能继续点；点「清空」可清除历史结果。注意：参考图直出可能更易受参考图人物外貌影响。
        </p>
        {error && <div className="error-box">⚠️ {error}</div>}
      </div>

      <div className="card result">
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <h2 style={{ margin: 0 }}>用户立绘</h2>
          {jobs.length > 0 && (
            <button className="copy-btn" onClick={() => setJobs([])}>
              清空
            </button>
          )}
        </div>
        <p className="hint">
          异性 · 参考图直出 · 共 {jobs.length} 张
          {runningCount > 0 ? ` · ${runningCount} 个生成中` : ""}
        </p>
        {jobs.length === 0 ? (
          <div className="result-body">
            <div className="empty-state">
              <span className="emoji">🧑‍🤝‍🧑</span>
              上传/应用角色立绘后点击「生成用户立绘」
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
                    <img src={job.url} alt="生成的用户立绘" />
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
