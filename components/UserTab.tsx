"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import ImageUploader from "./ImageUploader";
import GenTimer from "./GenTimer";
import { shrinkImageForUpload } from "@/lib/clientImage";
import type { VisionUsage } from "@/lib/ark";
import {
  buildUserPortraitPrompt,
  oppositeGender,
  isNonBinaryGender,
  USER_STYLE_SET_SYSTEM,
  buildUserStyleSetUserText,
  type CharacterInfo,
  type UserSet,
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
  // 第一步「提炼整体风格 + 用户信息」的 token 用量（仅自动模式现场提炼时有）
  setupUsage?: VisionUsage;
}

const SIZES = [
  { label: "2K · 9:16", value: "1440x2560" },
  { label: "4K · 9:16", value: "2160x3840" },
];

export default function UserTab({
  characterPortrait,
  onGoToCharacterTab,
}: Props) {
  const [gender, setGender] = useState("女");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [opening, setOpening] = useState("");
  const [size, setSize] = useState("1440x2560");

  // 角色立绘：仅用于提炼画风（方案 A：不作为图像参考喂给生图模型）
  const [manualImage, setManualImage] = useState<string | null>(null);
  const [manualImageName, setManualImageName] = useState<string | null>(null);
  const portrait = manualImage ?? characterPortrait;

  // 整体风格文字：可由角色立绘提炼，也可手动填写
  const [styleText, setStyleText] = useState("");
  const [styleExtracting, setStyleExtracting] = useState(false);

  // 用户角色信息（user_set）：由模型生成、可手动编辑
  const [userName, setUserName] = useState("");
  const [userBio, setUserBio] = useState("");
  const [userRelation, setUserRelation] = useState("");
  const [userPersonality, setUserPersonality] = useState("");

  // 整体风格 + 用户信息 提炼提示词外显（system / user 均可编辑）
  const [styleSystem, setStyleSystem] = useState(USER_STYLE_SET_SYSTEM);
  const [styleUserPrompt, setStyleUserPrompt] = useState("");
  const [styleUserEdited, setStyleUserEdited] = useState(false);

  const [error, setError] = useState<string | null>(null);

  // 多次生成：每次点击新建一个任务，可并发执行
  const [jobs, setJobs] = useState<GenJob[]>([]);
  const jobIdRef = useRef(0);
  const runningCount = jobs.filter((j) => j.status === "loading").length;

  const userGender = oppositeGender(gender);
  const charIsNonBinary = isNonBinaryGender(gender);

  const info: CharacterInfo = useMemo(
    () => ({ gender, name, bio, opening }),
    [gender, name, bio, opening]
  );

  const userSet: UserSet = useMemo(
    () => ({
      name: userName,
      bio: userBio,
      relation: userRelation,
      personality: userPersonality,
    }),
    [userName, userBio, userRelation, userPersonality]
  );

  // 提炼用的「用户提示词」默认随角色信息变化；用户手动编辑后则锁定
  const autoStyleUserPrompt = useMemo(
    () => buildUserStyleSetUserText(info),
    [info]
  );
  useEffect(() => {
    if (!styleUserEdited) setStyleUserPrompt(autoStyleUserPrompt);
  }, [autoStyleUserPrompt, styleUserEdited]);

  // 提示词外显：由整体风格 + 角色信息 + 用户角色信息拼装，可手动编辑
  const [prompt, setPrompt] = useState("");
  const [promptEdited, setPromptEdited] = useState(false);
  const autoPrompt = useMemo(
    () => buildUserPortraitPrompt(styleText, info, userSet),
    [styleText, info, userSet]
  );
  useEffect(() => {
    if (!promptEdited) setPrompt(autoPrompt);
  }, [autoPrompt, promptEdited]);

  // 从角色立绘一次性提炼「整体风格 + 用户角色信息」
  async function extractSetup(): Promise<{
    style: string;
    userSet: UserSet;
    usage?: VisionUsage;
  }> {
    if (!portrait) throw new Error("请先上传或应用一张角色立绘。");
    // 应用过来的立绘可能是超大 base64（data URL），发送前先压缩，避免 413 请求体过大
    const image = (await shrinkImageForUpload(portrait)) ?? portrait;
    const res = await fetch("/api/user-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        image,
        gender,
        name,
        bio,
        opening,
        systemPrompt: styleSystem,
        userPrompt: styleUserPrompt,
      }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "整体风格 / 用户信息提炼失败");
    return {
      style: (data.style as string) || "",
      userSet: data.userSet || {},
      usage: data.usage as VisionUsage | undefined,
    };
  }

  function applyUserSet(us: UserSet) {
    if (us.name !== undefined) setUserName(us.name || "");
    if (us.bio !== undefined) setUserBio(us.bio || "");
    if (us.relation !== undefined) setUserRelation(us.relation || "");
    if (us.personality !== undefined) setUserPersonality(us.personality || "");
  }

  async function handleExtractStyle() {
    setStyleExtracting(true);
    setError(null);
    try {
      const { style, userSet: us } = await extractSetup();
      if (style) setStyleText(style);
      applyUserSet(us);
    } catch (e) {
      setError(e instanceof Error ? e.message : "整体风格 / 用户信息提炼失败");
    } finally {
      setStyleExtracting(false);
    }
  }

  function updateJob(id: number, patch: Partial<GenJob>) {
    setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
  }

  async function handleGenerate() {
    if (!prompt.trim()) return;

    // 预检：未手动编辑提示词时，每次都会重新提炼，必须有角色立绘
    if (!promptEdited && !portrait) {
      setError("请上传/应用一张角色立绘以提炼整体风格（或手动编辑提示词后再生成）。");
      return;
    }
    setError(null);

    // 快照当前输入，避免请求进行中用户改动影响这次生成
    const snapInfo = info;
    const snapGender = gender;
    const snapName = name;
    const snapBio = bio;
    const snapOpening = opening;
    const snapSize = size;
    const snapPromptEdited = promptEdited;
    const snapPrompt = prompt;
    let snapStyle = snapPromptEdited ? styleText.trim() : "";
    let snapUserSet = snapPromptEdited
      ? userSet
      : { name: "", bio: "", relation: "", personality: "" };

    // 自动模式下：每次重新生成都清空上一次的提炼结果，强制重新提炼
    if (!snapPromptEdited) {
      setStyleText("");
      applyUserSet({ name: "", bio: "", relation: "", personality: "" });
    }

    const id = ++jobIdRef.current;
    const start = Date.now();
    // 新任务插到最前面，可并发执行，保留历史结果
    setJobs((prev) => [{ id, status: "loading", startedAt: start }, ...prev]);

    try {
      // 未手动编辑提示词时，现场一次性重新提炼整体风格 + 用户信息
      let setupUsage: VisionUsage | undefined;
      if (!snapPromptEdited) {
        const { style, userSet: us, usage } = await extractSetup();
        snapStyle = style;
        snapUserSet = { ...snapUserSet, ...us };
        setupUsage = usage;
        if (style) setStyleText(style);
        applyUserSet(us);
        // 提炼一返回就把第一步 token 用量挂到当前任务，生成图还没好时即可看到
        updateJob(id, { setupUsage });
      }
      const finalPrompt = snapPromptEdited
        ? snapPrompt
        : buildUserPortraitPrompt(snapStyle, snapInfo, snapUserSet);

      const res = await fetch("/api/generate-user", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          styleText: snapStyle,
          gender: snapGender,
          name: snapName,
          bio: snapBio,
          opening: snapOpening,
          size: snapSize,
          prompt: finalPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "用户立绘生成失败");
      const url = (data.images || []).find((u: string) => u);
      if (!url) throw new Error("未返回图片");
      updateJob(id, {
        status: "done",
        url,
        elapsedMs: Date.now() - start,
        setupUsage,
      });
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
          上传角色立绘、填写角色信息，点一下「生成用户立绘」即可——系统会自动提炼「整体风格」（画风 + 内容调性）并生成与角色风格统一的异性用户立绘（整体风格提炼、提示词编辑都在「高级设置」里）。
        </p>

        <ImageUploader
          label="角色立绘（用于提炼画风）"
          optional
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
            {["女", "男", "非二元"].map((g) => (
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
            {charIsNonBinary
              ? "角色为非二元性别，用户也将生成为非二元性别（non-binary，与角色一致）"
              : `用户将生成为角色的异性：${userGender}性`}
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

        <h3 className="step-title">第一步 · 提炼整体风格 + 用户信息</h3>
        <p className="hint" style={{ marginTop: 0 }}>
          基于角色立绘 + 角色信息，一次性提炼「整体风格」与配对的异性「用户角色信息」（自动写入第二步提示词）。
        </p>

        <div className="field">
          <label>
            提炼 · 系统提示词
            <span className="opt">system，可编辑，输出严格 JSON</span>
          </label>
          <textarea
            rows={8}
            value={styleSystem}
            onChange={(e) => setStyleSystem(e.target.value)}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
            <button
              className="copy-btn"
              onClick={() => setStyleSystem(USER_STYLE_SET_SYSTEM)}
            >
              恢复默认
            </button>
          </div>
        </div>

        <div className="field">
          <label>
            提炼 · 用户提示词
            <span className="opt">user，可编辑</span>
          </label>
          <textarea
            rows={3}
            value={styleUserPrompt}
            onChange={(e) => {
              setStyleUserPrompt(e.target.value);
              setStyleUserEdited(true);
            }}
          />
          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 8 }}>
            <button
              className="copy-btn"
              onClick={() => setStyleUserEdited(false)}
            >
              恢复默认
            </button>
          </div>
        </div>

        <div className="field">
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <button
              className="copy-btn"
              onClick={handleExtractStyle}
              disabled={styleExtracting || !portrait}
            >
              {styleExtracting ? "提炼中…" : "提炼整体风格 + 用户信息"}
            </button>
          </div>
          <p className="hint" style={{ marginTop: 6, marginBottom: 0 }}>
            提炼结果（整体风格 + 用户信息）会自动并入下方第二步提示词，可在此编辑；若直接生成且未提炼，会先自动提炼一次。
          </p>
        </div>

        <div className="field">
          <label>
            提炼结果 · 整体风格
            <span className="opt">基于图片，可编辑</span>
          </label>
          <textarea
            rows={5}
            placeholder="点上方按钮后，这里会显示从角色立绘提炼出的整体风格（画风 + 内容调性）"
            value={styleText}
            onChange={(e) => setStyleText(e.target.value)}
          />
        </div>

        <div className="field">
          <label>
            提炼结果 · 用户信息（user_set）
            <span className="opt">基于角色名称/简介/开场白，可编辑</span>
          </label>
          <input
            type="text"
            placeholder="用户角色名（不同于角色名）"
            value={userName}
            onChange={(e) => setUserName(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <input
            type="text"
            placeholder="一句话介绍（≤15 词，含年龄 18+、身份、与角色关系）"
            value={userBio}
            onChange={(e) => setUserBio(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <input
            type="text"
            placeholder="剧情关系（10-20 字，如何相遇/相处）"
            value={userRelation}
            onChange={(e) => setUserRelation(e.target.value)}
            style={{ marginBottom: 8 }}
          />
          <input
            type="text"
            placeholder="性格关键词（2-4 个词）"
            value={userPersonality}
            onChange={(e) => setUserPersonality(e.target.value)}
          />
        </div>

        <h3 className="step-title">第二步 · 生成用户立绘</h3>
        <div className="field">
          <label>
            用户立绘提示词
            <span className="opt">发送给 Seedream，可编辑（含自动生成的用户信息）</span>
          </label>
          <textarea
            rows={12}
            value={prompt}
            placeholder="随画风描述与角色信息自动拼装，可手动修改"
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
          可多次点击连续生成，生成过程中也能继续点；自动模式下每次生成都会清空上一次提炼结果并重新从角色立绘提炼整体风格 + 用户信息。点「清空」可清除历史结果。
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
          {charIsNonBinary ? "非二元" : "异性"} · 与角色立绘统一画风 · 共 {jobs.length} 张
          {runningCount > 0 ? ` · ${runningCount} 个生成中` : ""}
        </p>
        {jobs.length === 0 ? (
          <div className="result-body">
            <div className="empty-state">
              <span className="emoji">🧑‍🤝‍🧑</span>
              填好角色信息后点击「生成用户立绘」
            </div>
          </div>
        ) : (
          <div className="gallery">
            {jobs.map((job) => (
              <div className="gallery-item" key={job.id}>
                <div className="gallery-timer">
                  <GenTimer startedAt={job.startedAt} elapsedMs={job.elapsedMs} />
                </div>
                {job.setupUsage && (
                  <div className="gallery-usage" title="第一步「提炼整体风格 + 用户信息」的 token 消耗">
                    第一步提炼 · 输入 {job.setupUsage.prompt_tokens} / 输出{" "}
                    {job.setupUsage.completion_tokens} tokens
                  </div>
                )}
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
